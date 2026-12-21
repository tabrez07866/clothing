"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { DataTable, Column } from "@/components/DataTable";
import { adminGraphql, UPLOAD_URL } from "@/lib/graphql";

type Category = { id: string; name: string };
type Product = {
  id: string;
  name: string;
  description?: string;
  price: string;
  compareAtPrice?: string | null;
  size: string;
  stock: number;
  imageUrl: string;
  galleryImages?: string[] | string;
  category?: { id?: string; name: string } | null;
};

function parseGallery(val?: string[] | string | null): string[] {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function ProductsContent() {
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [compareAtPrice, setCompareAtPrice] = useState("");
  const [size, setSize] = useState("M");
  const [categoryId, setCategoryId] = useState("");
  const [imageUrl, setImageUrl] = useState(searchParams.get("imageUrl") || "");
  const [galleryUrls, setGalleryUrls] = useState<string[]>([]);
  const [galleryInput, setGalleryInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [varProductId, setVarProductId] = useState("")
  const [sku, setSku] = useState("")
  const [varPrice, setVarPrice] = useState("")
  const [varStock, setVarStock] = useState("10")
  const [varSize, setVarSize] = useState("M")
  const [varColor, setVarColor] = useState("")
  const [varMsg, setVarMsg] = useState("")
  const [bulkJson, setBulkJson] = useState("");
  const [bulkStatus, setBulkStatus] = useState("");
  const [importing, setImporting] = useState(false);

  async function loadProducts() {
    const data = await adminGraphql<{ products: Product[]; categories: Category[] }>(`{
      categories { id name }
      products { id name description price compareAtPrice size stock imageUrl galleryImages category { id name } }
    }`);
    setProducts(data.products || []);
    setCategories(data.categories || []);
  }

  useEffect(() => {
    loadProducts();
  }, []);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const token = localStorage.getItem("admin_token");
    if (!file || !token) return;
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(UPLOAD_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (data.url) setImageUrl(data.url);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleGalleryUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    const token = localStorage.getItem("admin_token");
    if (!files?.length || !token) return;
    try {
      setUploading(true);
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch(UPLOAD_URL, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        const data = await res.json();
        if (data.url) uploaded.push(data.url);
      }
      if (uploaded.length) setGalleryUrls((prev) => [...prev, ...uploaded]);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function startEditProduct(p: Product) {
    setEditingProductId(p.id);
    setName(p.name);
    setDescription(p.description || "");
    setPrice(String(p.price));
    setCompareAtPrice(p.compareAtPrice ? String(p.compareAtPrice) : "");
    setSize(p.size || "M");
    setCategoryId(p.category?.id || "");
    setImageUrl(p.imageUrl || "");
    setGalleryUrls(parseGallery(p.galleryImages));
    setGalleryInput("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetProductForm() {
    setEditingProductId(null);
    setName("");
    setDescription("");
    setPrice("");
    setCompareAtPrice("");
    setSize("M");
    setCategoryId("");
    setImageUrl("");
    setGalleryUrls([]);
    setGalleryInput("");
  }

  async function addProduct(e: React.FormEvent) {
    e.preventDefault();
    const extraFromText = galleryInput
      .split(/\r?\n/)
      .map((u) => u.trim())
      .filter(Boolean);
    const allGallery = Array.from(new Set([...galleryUrls, ...extraFromText]));
    const parsedCompare = compareAtPrice.trim() ? parseFloat(compareAtPrice) : 0;
    if (editingProductId) {
      await adminGraphql(
        `mutation (
          $id: ID!, $name: String, $description: String, $price: Float, $compareAtPrice: Float, $size: String,
          $categoryId: ID, $imageUrl: String, $galleryImages: [String]
        ) {
          updateProduct(
            id: $id, name: $name, description: $description, price: $price, compareAtPrice: $compareAtPrice, size: $size,
            categoryId: $categoryId, imageUrl: $imageUrl, galleryImages: $galleryImages
          ) { product { id } }
        }`,
        {
          id: editingProductId,
          name,
          description,
          price: parseFloat(price),
          compareAtPrice: isNaN(parsedCompare) ? 0 : parsedCompare,
          size,
          categoryId: categoryId || "",
          imageUrl,
          galleryImages: allGallery,
        }
      );
    } else {
      await adminGraphql(
        `mutation ($name: String!, $description: String, $price: Float!, $compareAtPrice: Float, $size: String, $categoryId: ID, $imageUrl: String, $galleryImages: [String]) {
          createProduct(name: $name, description: $description, price: $price, compareAtPrice: $compareAtPrice, size: $size, categoryId: $categoryId, imageUrl: $imageUrl, galleryImages: $galleryImages) {
            product { id }
          }
        }`,
        {
          name,
          description,
          price: parseFloat(price),
          compareAtPrice: parsedCompare > 0 ? parsedCompare : null,
          size,
          categoryId: categoryId || null,
          imageUrl,
          galleryImages: allGallery,
        }
      );
    }
    resetProductForm();
    loadProducts();
  }

  async function restockProduct(p: Product) {
    await adminGraphql(
      `mutation ($id: ID!, $stock: Int!) {
        updateProduct(id: $id, stock: $stock) { product { id stock } }
      }`,
      { id: p.id, stock: p.stock + 5 }
    );
    loadProducts();
  }

  async function savePrice(id: string) {
    const parsed = parseFloat(editPrice);
    if (isNaN(parsed)) return;
    await adminGraphql(
      `mutation ($id: ID!, $price: Float!) {
        updateProduct(id: $id, price: $price) { product { id price } }
      }`,
      { id, price: parsed }
    );
    setEditingId(null);
    loadProducts();
  }

  async function deleteProduct(id: string) {
    await adminGraphql(`mutation ($id: ID!) { deleteProduct(id: $id) { ok } }`, { id });
    loadProducts();
  }

  async function addVariant(e: React.FormEvent) {
    e.preventDefault();
    setVarMsg("");
    await adminGraphql(
      `mutation ($productId: ID!, $sku: String!, $price: Float!, $stock: Int, $attributes: JSONString!) {
        createVariant(productId: $productId, sku: $sku, price: $price, stock: $stock, attributes: $attributes) {
          variant { id sku }
        }
      }`,
      {
        productId: varProductId,
        sku: sku.trim(),
        price: parseFloat(varPrice),
        stock: parseInt(varStock, 10) || 10,
        // Convert simple inputs into a JSON string for GraphQL's JSONString!
        attributes: JSON.stringify({ Size: varSize, Color: varColor.trim() || "Default" }),
      }
    );
    setSku("");
    setVarPrice("");
    setVarColor("");
    setVarMsg("Variant added!");
    loadProducts();
  }

  async function handleBulkImport(e: React.FormEvent) {
    e.preventDefault();
    setBulkStatus("");
    try {
      setImporting(true);
      const items = JSON.parse(bulkJson);
      if (!Array.isArray(items)) throw new Error("JSON must be an array [...]");

      let createdCount = 0;
      for (const item of items) {
        const matchedCat = categories.find(
          (c) => c.name.toLowerCase() === String(item.category || "").toLowerCase()
        );
        const prodRes = await adminGraphql<{ createProduct: { product: { id: string } } }>(
          `mutation ($name: String!, $price: Float!, $size: String, $stock: Int, $categoryId: ID, $imageUrl: String) {
            createProduct(name: $name, price: $price, size: $size, stock: $stock, categoryId: $categoryId, imageUrl: $imageUrl) {
              product { id }
            }
          }`,
          {
            name: item.name,
            price: Number(item.price),
            size: item.size || "M",
            stock: Number(item.stock ?? 10),
            categoryId: matchedCat?.id || null,
            imageUrl: item.imageUrl || "",
          }
        );

        const newProductId = prodRes.createProduct.product.id;
        if (Array.isArray(item.variants)) {
          for (const v of item.variants) {
            await adminGraphql(
              `mutation ($productId: ID!, $sku: String!, $price: Float!, $stock: Int, $attributes: JSONString!) {
                createVariant(productId: $productId, sku: $sku, price: $price, stock: $stock, attributes: $attributes) {
                  variant { id }
                }
              }`,
              {
                productId: newProductId,
                sku: v.sku,
                price: Number(v.price ?? item.price),
                stock: Number(v.stock ?? 10),
                attributes: JSON.stringify(v.attributes || {}),
              }
            );
          }
        }
        createdCount++;
      }

      setBulkJson("");
      setBulkStatus(`Imported ${createdCount} products and their variants!`);
      loadProducts();
    } catch (err) {
      setBulkStatus(err instanceof Error ? err.message : "Bulk import failed");
    } finally {
      setImporting(false);
    }
  }

  const productColumns: Column<Product>[] = [
    {
      header: "Product",
      render: (p) => (
        <div className="flex items-center gap-3">
          {p.imageUrl ? (
            <img src={p.imageUrl} alt={p.name} className="h-12 w-12 rounded-lg border border-zinc-200 bg-zinc-50 object-contain" />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-100 text-xs text-zinc-400">
              N/A
            </div>
          )}
          <span className="font-semibold text-zinc-900">{p.name}</span>
        </div>
      ),
    },
    {
      header: "Category",
      render: (p) =>
        p.category ? (
          <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
            {p.category.name}
          </span>
        ) : (
          <span className="text-zinc-400">—</span>
        ),
    },
    {
      header: "Size",
      render: (p) => (
        <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium">{p.size}</span>
      ),
    },
    {
      header: "Price",
      render: (p) =>
        editingId === p.id ? (
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              step="0.01"
              value={editPrice}
              onChange={(e) => setEditPrice(e.target.value)}
              className="w-20 rounded border border-zinc-300 px-2 py-1 text-sm"
            />
            <button
              onClick={() => savePrice(p.id)}
              className="rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Save
            </button>
            <button
              onClick={() => setEditingId(null)}
              className="rounded border border-zinc-300 px-2 py-1 text-xs hover:bg-zinc-100"
            >
              Cancel
            </button>
          </div>
        ) : (
          <span className="font-medium">${p.price}</span>
        ),
    },
    {
      header: "Stock",
      render: (p) => (
        <span className={p.stock > 0 ? "font-medium text-emerald-600" : "font-medium text-red-500"}>
          {p.stock}
        </span>
      ),
    },
    {
      header: "Actions",
      className: "text-right",
      render: (p) => (
        <div className="flex justify-end gap-2">
          <button
            onClick={() => startEditProduct(p)}
            className="rounded border border-blue-300 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
          >
            Edit
          </button>
          <button
            onClick={() => {
              setEditingId(p.id);
              setEditPrice(p.price);
            }}
            className="rounded border border-zinc-300 px-2.5 py-1 text-xs font-medium hover:bg-zinc-100"
          >
            Edit Price
          </button>
          <button
            onClick={() => restockProduct(p)}
            className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
          >
            +5 Stock
          </button>
          <button
            onClick={() => deleteProduct(p.id)}
            className="rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <main className="mx-auto max-w-5xl p-8 text-zinc-900">
      <h1 className="mb-6 text-2xl font-bold">Products</h1>

      <section className="mb-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold">
          {editingProductId ? "Edit Product" : "Add New Product"}
        </h2>
        <form onSubmit={addProduct} className="flex flex-wrap gap-3">
          <input
            placeholder="Product name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="flex-1 min-w-[180px] rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          <input
            placeholder="Price ($)"
            type="number"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
            className="w-28 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          <input
            placeholder="Compare at ($)"
            type="number"
            step="0.01"
            value={compareAtPrice}
            onChange={(e) => setCompareAtPrice(e.target.value)}
            title="Original price before discount (optional)"
            className="w-32 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          <input
            placeholder="Image URL (optional)"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className="flex-1 min-w-[200px] rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          <label className="cursor-pointer rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100">
            {uploading ? "Uploading..." : "Upload Image"}
            <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
          </label>
          <label className="cursor-pointer rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100">
            {uploading ? "Uploading..." : "+ Gallery Photos"}
            <input type="file" accept="image/*" multiple onChange={handleGalleryUpload} className="hidden" />
          </label>
          <select
            value={size}
            onChange={(e) => setSize(e.target.value)}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          >
            <option value="S">S</option>
            <option value="M">M</option>
            <option value="L">L</option>
            <option value="XL">XL</option>
          </select>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          >
            <option value="">No Category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <div className="w-full space-y-2">
            {galleryUrls.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {galleryUrls.map((url) => (
                  <div key={url} className="relative h-14 w-14 overflow-hidden rounded-lg border">
                    <img src={url} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setGalleryUrls((prev) => prev.filter((u) => u !== url))}
                      className="absolute right-0.5 top-0.5 rounded bg-black/70 px-1 text-[10px] text-white"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
            <textarea
              rows={2}
              placeholder="Product description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs outline-none focus:border-blue-600"
            />
            <textarea
              rows={2}
              placeholder="Extra gallery image URLs (optional, one URL per line)"
              value={galleryInput}
              onChange={(e) => setGalleryInput(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs outline-none focus:border-blue-600"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
            >
              {editingProductId ? "Update Product" : "Add Product"}
            </button>
            {editingProductId && (
              <button
                type="button"
                onClick={resetProductForm}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">All Products ({products.length})</h2>
        <DataTable
          columns={productColumns}
          data={products}
          keyExtractor={(p) => p.id}
          emptyMessage="No products yet. Add your first product above."
        />
      </section>

      <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold">Add Product Variant</h2>
        <form onSubmit={addVariant} className="flex flex-wrap gap-3">
          <select
            value={varProductId}
            onChange={(e) => setVarProductId(e.target.value)}
            required
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          >
            <option value="">Select Product...</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <input
            placeholder="SKU (e.g. HOODIE-BLK-M)"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            required
            className="w-44 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          <input
            placeholder="Price ($)"
            type="number"
            step="0.01"
            value={varPrice}
            onChange={(e) => setVarPrice(e.target.value)}
            required
            className="w-24 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          <input
            placeholder="Stock"
            type="number"
            value={varStock}
            onChange={(e) => setVarStock(e.target.value)}
            required
            className="w-20 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          <select
            value={varSize}
            onChange={(e) => setVarSize(e.target.value)}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          >
            <option value="S">S</option>
            <option value="M">M</option>
            <option value="L">L</option>
            <option value="XL">XL</option>
          </select>
          <input
            placeholder="Color (e.g. Black)"
            value={varColor}
            onChange={(e) => setVarColor(e.target.value)}
            required
            className="w-32 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          <button
            type="submit"
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
          >
            Add Variant
          </button>
        </form>
        {varMsg && <p className="mt-3 text-sm font-medium text-emerald-600">{varMsg}</p>}
      </section>

      <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="mb-2 text-lg font-bold">Bulk Import Products & Variants (JSON)</h2>
        <p className="mb-3 text-xs text-zinc-500">
          Paste a JSON array of products (with optional <code>variants</code>) to create everything in one click.
        </p>
        <form onSubmit={handleBulkImport} className="space-y-3">
          <textarea
            rows={6}
            placeholder='[{"name":"Hoodie","price":45,"size":"M","stock":10,"imageUrl":"https://...","variants":[{"sku":"HD-M","price":45,"stock":5,"attributes":{"Size":"M","Color":"Black"}}]}]'
            value={bulkJson}
            onChange={(e) => setBulkJson(e.target.value)}
            required
            className="w-full rounded-lg border border-zinc-300 p-3 font-mono text-xs outline-none focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={importing}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:bg-emerald-300"
          >
            {importing ? "Importing..." : "Import All"}
          </button>
        </form>
        {bulkStatus && <p className="mt-3 text-sm font-medium text-emerald-700">{bulkStatus}</p>}
      </section>

    </main>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-zinc-500">Loading products...</p>}>
      <ProductsContent />
    </Suspense>
  );
}
