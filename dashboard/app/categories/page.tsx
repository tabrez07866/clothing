"use client";
import { useEffect, useState } from "react";
import { adminGraphql } from "@/lib/graphql";

type Category = { id: string; name: string };

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryName, setCategoryName] = useState("");

  async function loadCategories() {
    const data = await adminGraphql<{ categories: Category[] }>(`{ categories { id name } }`);
    setCategories(data.categories || []);
  }

  useEffect(() => {
    loadCategories();
  }, []);

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    await adminGraphql(
      `mutation ($name: String!) {
        createCategory(name: $name) { category { id name } }
      }`,
      { name: categoryName }
    );
    setCategoryName("");
    loadCategories();
  }

  return (
    <main className="mx-auto max-w-4xl p-8 text-zinc-900">
      <h1 className="mb-6 text-2xl font-bold">Categories</h1>

      <section className="mb-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold">Add Category</h2>
        <form onSubmit={addCategory} className="flex gap-3">
          <input
            placeholder="Category name (e.g. Shirts)"
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
            required
            className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
          />
          <button
            type="submit"
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
          >
            Add Category
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold">All Categories ({categories.length})</h2>
        {categories.length === 0 ? (
          <p className="text-sm text-zinc-500">No categories yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {categories.map((c) => (
              <li key={c.id} className="py-3 text-sm font-medium">
                {c.name}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
