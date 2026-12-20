"use client";

import { useEffect, useState } from "react";
import { adminGraphql } from "@/lib/graphql";


//use the propmt
type Product = {
    id: string;
    name: string;
    price: string;
    imageUrl: string;
};

type Collection = {
    id: string;
    name: string;
    slug: string;
    description: string;
    imageUrl: string;
    isActive: boolean;
    products: Product[];
};

const EMPTY_FORM = {
    name: "",
    slug: "",
    description: "",
    imageUrl: "",
    isActive: true,
};

export default function CollectionsAdminPage() {
    const [collections, setCollections] = useState<Collection[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [form, setForm] = useState(EMPTY_FORM);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    async function loadData() {
        try {
            const data = await adminGraphql<{
                collections: Collection[];
                products: Product[];
            }>(`{
        collections(includeInactive: true) {
          id name slug description imageUrl isActive
          products { id name price imageUrl }
        }
        products { id name price imageUrl }
      }`);
            setCollections(data.collections || []);
            setProducts(data.products || []);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to load");
        }
    }

    useEffect(() => {
        loadData();
    }, []);

    function toggleProduct(id: string) {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
    }

    function startEdit(col: Collection) {
        setEditingId(col.id);
        setForm({
            name: col.name,
            slug: col.slug,
            description: col.description,
            imageUrl: col.imageUrl,
            isActive: col.isActive,
        });
        setSelectedIds(col.products.map((p) => p.id));
    }

    function resetForm() {
        setEditingId(null);
        setForm(EMPTY_FORM);
        setSelectedIds([]);
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError("");
        setSaving(true);
        try {
            if (editingId) {
                await adminGraphql(
                    `mutation (
            $id: ID!, $name: String, $slug: String,
            $description: String, $imageUrl: String,
            $isActive: Boolean, $productIds: [ID]
          ) {
            updateCollection(
              id: $id, name: $name, slug: $slug,
              description: $description, imageUrl: $imageUrl,
              isActive: $isActive, productIds: $productIds
            ) { collection { id } }
          }`,
                    { id: editingId, ...form, productIds: selectedIds }
                );
            } else {
                await adminGraphql(
                    `mutation (
            $name: String!, $slug: String,
            $description: String, $imageUrl: String,
            $isActive: Boolean, $productIds: [ID]
          ) {
            createCollection(
              name: $name, slug: $slug,
              description: $description, imageUrl: $imageUrl,
              isActive: $isActive, productIds: $productIds
            ) { collection { id } }
          }`,
                    { ...form, productIds: selectedIds }
                );
            }
            resetForm();
            await loadData();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Save failed");
        } finally {
            setSaving(false);
        }
    }

    async function handleDelete(id: string) {
        await adminGraphql(
            `mutation ($id: ID!) { deleteCollection(id: $id) { ok } }`,
            { id }
        );
        await loadData();
    }

    return (
        <main className="mx-auto max-w-5xl p-6 space-y-8">
            <h1 className="text-2xl font-bold">Manage Collections</h1>
            {error && <p className="rounded bg-red-50 p-3 text-sm text-red-600">{error}</p>}

            {/* Create / Edit Form */}
            <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border bg-white p-5">
                <h2 className="font-semibold">
                    {editingId ? "Edit Collection" : "New Collection"}
                </h2>

                <div className="grid gap-3 sm:grid-cols-2">
                    <input
                        required
                        placeholder="Name (e.g. Best Sellers)"
                        value={form.name}
                        onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                        className="rounded-lg border px-3 py-2 text-sm"
                    />
                    <input
                        placeholder="Slug (optional, e.g. best-sellers)"
                        value={form.slug}
                        onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                        className="rounded-lg border px-3 py-2 text-sm"
                    />
                </div>

                <input
                    placeholder="Cover Image URL"
                    value={form.imageUrl}
                    onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                />

                <textarea
                    rows={2}
                    placeholder="Description (optional)"
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                />

                <label className="flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={form.isActive}
                        onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                    />
                    Active (visible on website)
                </label>

                {/* Product Picker */}
                <div>
                    <p className="mb-2 text-sm font-medium">
                        Select Products ({selectedIds.length} selected)
                    </p>
                    <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto rounded-lg border p-3 sm:grid-cols-3">
                        {products.map((prod) => (
                            <label key={prod.id} className="flex items-center gap-2 text-xs">
                                <input
                                    type="checkbox"
                                    checked={selectedIds.includes(prod.id)}
                                    onChange={() => toggleProduct(prod.id)}
                                />
                                <span className="truncate">{prod.name}</span>
                            </label>
                        ))}
                    </div>
                </div>

                <div className="flex gap-2">
                    <button
                        type="submit"
                        disabled={saving}
                        className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
                    >
                        {saving ? "Saving..." : editingId ? "Update Collection" : "Create Collection"}
                    </button>
                    {editingId && (
                        <button
                            type="button"
                            onClick={resetForm}
                            className="rounded-lg border px-4 py-2 text-sm"
                        >
                            Cancel
                        </button>
                    )}
                </div>
            </form>

            {/* Existing Collections */}
            <div className="grid gap-4 sm:grid-cols-2">
                {collections.map((col) => (
                    <div key={col.id} className="flex items-center justify-between rounded-xl border bg-white p-4">
                        <div className="flex items-center gap-3">
                            {col.imageUrl && (
                                <img src={col.imageUrl} alt={col.name} className="h-14 w-14 rounded-lg object-cover" />
                            )}
                            <div>
                                <p className="font-semibold">{col.name}</p>
                                <p className="text-xs text-zinc-500">
                                    /{col.slug} · {col.products.length} products ·{" "}
                                    {col.isActive ? "Active" : "Hidden"}
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-2 text-xs">
                            <button onClick={() => startEdit(col)} className="text-blue-600 hover:underline ">
                                Edit
                            </button>
                            <button onClick={() => handleDelete(col.id)} className="text-red-600 hover:underline">
                                Delete
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </main>
    );
}