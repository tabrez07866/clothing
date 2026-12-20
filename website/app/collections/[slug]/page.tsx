"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowUpDown, Check, Search, SlidersHorizontal, X } from "lucide-react";
import { graphqlRequest } from "@/lib/graphql";
import { useCart } from "@/context/CartContext";

type Product = {
  id: string;
  name: string;
  price: string;
  size: string;
  stock: number;
  imageUrl: string;
  category?: { name: string } | null;
};

type Collection = {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  products: Product[];
};

const SIZES = ["", "S", "M", "L", "XL"];

function CollectionDetailContent() {
  const { slug } = useParams<{ slug: string }>();
  const { addToCart, openCart } = useCart();
  const [collection, setCollection] = useState<Collection | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [sizeFilter, setSizeFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sort, setSort] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<"filter" | "sort" | null>(null);

  useEffect(() => {
    if (slug === "all") {
      graphqlRequest<{ products: Product[] }>(
        `{ products { id name price size stock imageUrl category { name } } }`
      )
        .then((data) =>
          setCollection({
            id: "all",
            name: "All Products",
            description: "Explore every piece in our store with filters, sizes, and sorting.",
            imageUrl: "",
            products: data.products || [],
          })
        )
        .finally(() => setLoading(false));
      return;
    }

    graphqlRequest<{ collection: Collection | null }>(
      `query ($slug: String!) {
        collection(slug: $slug) {
          id name description imageUrl
          products { id name price size stock imageUrl category { name } }
        }
      }`,
      { slug }
    )
      .then((data) => setCollection(data.collection))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <main className="w-full px-4 py-10 sm:px-8 lg:px-14">
        <div className="h-52 animate-pulse rounded-2xl bg-stone-200" />
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="aspect-square animate-pulse rounded-2xl bg-stone-200" />
          ))}
        </div>
      </main>
    );
  }

  if (!collection) {
    return (
      <main className="w-full px-4 py-16 text-center sm:px-8 lg:px-14">
        <h1 className="text-2xl font-bold">Collection not found</h1>
        <Link href="/collections" className="mt-4 inline-block text-sm underline">
          Back to Collections
        </Link>
      </main>
    );
  }

  const availableCategories = Array.from(
    new Set(
      collection.products
        .map((p) => p.category?.name)
        .filter((name): name is string => Boolean(name))
    )
  );

  const filteredProducts = collection.products
    .filter((p) => {
      if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (sizeFilter && p.size.toUpperCase() !== sizeFilter.toUpperCase()) return false;
      if (categoryFilter && p.category?.name !== categoryFilter) return false;
      if (inStockOnly && p.stock <= 0) return false;
      return true;
    })
    .sort((a, b) => {
      if (sort === "price_asc") return Number(a.price) - Number(b.price);
      if (sort === "price_desc") return Number(b.price) - Number(a.price);
      return 0;
    });

  const activeFilterCount =
    (search ? 1 : 0) +
    (sizeFilter ? 1 : 0) +
    (categoryFilter ? 1 : 0) +
    (inStockOnly ? 1 : 0);
  const hasActiveFilter = activeFilterCount > 0 || Boolean(sort);

  function clearAllFilters() {
    setSearch("");
    setSizeFilter("");
    setCategoryFilter("");
    setSort("");
    setInStockOnly(false);
  }

  return (
    <main className="w-full px-4 py-8 pb-20 sm:px-8 lg:px-14 lg:pb-12">
      {/* Collection Banner */}
      <div className="mb-8 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
        {collection.imageUrl && (
          <img
            src={collection.imageUrl}
            alt={collection.name}
            className="h-48 w-full object-cover sm:h-64"
          />
        )}
        <div className="flex flex-wrap items-end justify-between gap-3 p-6">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-stone-900">
              {collection.name}
            </h1>
            {collection.description && (
              <p className="mt-1.5 text-sm text-stone-600">{collection.description}</p>
            )}
          </div>
          <span className="text-xs font-semibold text-stone-500 sm:text-sm">
            {filteredProducts.length} of {collection.products.length} products
          </span>
        </div>
      </div>

      {/* Mobile Search Bar */}
      <div className="relative mb-4 lg:hidden">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input
          placeholder={`Search in ${collection.name}...`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-10 pr-3.5 text-sm shadow-xs outline-none transition focus:border-stone-900"
        />
      </div>

      <div className="lg:flex lg:items-start lg:gap-8">
        {/* Desktop Left Filter Sidebar */}
        <aside className="hidden w-64 shrink-0 space-y-5 rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs lg:sticky lg:top-20 lg:block">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <span className="flex items-center gap-2 text-sm font-bold text-stone-900">
              <SlidersHorizontal className="h-4 w-4" />
              Filters
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-semibold text-amber-800 hover:underline"
              >
                Reset
              </button>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold tracking-wider text-stone-500 uppercase">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
              <input
                placeholder="Search items..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/70 py-2 pl-8 pr-3 text-xs outline-none transition focus:border-stone-900 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold tracking-wider text-stone-500 uppercase">
              Sort By
            </label>
            <div className="space-y-1.5 text-xs">
              {[
                { val: "", label: "Featured" },
                { val: "price_asc", label: "Price: Low → High" },
                { val: "price_desc", label: "Price: High → Low" },
              ].map((opt) => (
                <button
                  key={opt.val || "featured"}
                  type="button"
                  onClick={() => setSort(opt.val)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left font-medium transition ${
                    sort === opt.val
                      ? "bg-stone-900 text-white"
                      : "text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  <span>{opt.label}</span>
                  {sort === opt.val && <Check className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-stone-100 pt-4">
            <label className="flex cursor-pointer items-center justify-between text-xs font-semibold text-stone-800">
              <span>In Stock Only</span>
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="h-4 w-4 accent-amber-700"
              />
            </label>
          </div>

          {availableCategories.length > 0 && (
            <div className="border-t border-stone-100 pt-4">
              <p className="mb-2 text-xs font-semibold tracking-wider text-stone-500 uppercase">
                Category
              </p>
              <div className="space-y-1 text-xs">
                <button
                  type="button"
                  onClick={() => setCategoryFilter("")}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-medium transition ${
                    categoryFilter === ""
                      ? "bg-amber-50 font-semibold text-amber-800"
                      : "text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  <span>All Categories</span>
                  {categoryFilter === "" && <Check className="h-3.5 w-3.5" />}
                </button>
                {availableCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-medium transition ${
                      categoryFilter === cat
                        ? "bg-amber-50 font-semibold text-amber-800"
                        : "text-stone-700 hover:bg-stone-100"
                    }`}
                  >
                    <span>{cat}</span>
                    {categoryFilter === cat && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="border-t border-stone-100 pt-4">
            <p className="mb-2 text-xs font-semibold tracking-wider text-stone-500 uppercase">
              Size
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {SIZES.map((s) => (
                <button
                  key={s || "all"}
                  type="button"
                  onClick={() => setSizeFilter(s)}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    sizeFilter === s
                      ? "bg-stone-900 text-white"
                      : "border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  {s || "All"}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right: Product Grid */}
        <div className="min-w-0 flex-1">
          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
              <p className="text-sm font-medium text-stone-600">
                No matching products in this collection.
              </p>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="mt-3 rounded-full bg-stone-900 px-4 py-1.5 text-xs font-semibold text-white"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {filteredProducts.map((p) => (
                <div
                  key={p.id}
                  className="group flex flex-col justify-between rounded-2xl border border-stone-200/80 bg-white p-3 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-4"
                >
                  <Link href={`/products/${p.id}`}>
                    {p.imageUrl && (
                      <div className="mb-3 overflow-hidden rounded-xl bg-stone-100">
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="aspect-square w-full object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                    )}
                    <div className="mb-1 flex flex-wrap gap-1">
                      {p.category?.name && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          {p.category.name}
                        </span>
                      )}
                      {p.size && (
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                          {p.size}
                        </span>
                      )}
                    </div>
                    <h2 className="line-clamp-1 font-[family-name:var(--font-display)] text-sm font-semibold text-stone-900 sm:text-base">
                      {p.name}
                    </h2>
                    <div className="mt-1 flex items-center justify-between">
                      <p className="text-base font-bold text-stone-900">${p.price}</p>
                      <p className={`text-[11px] font-medium ${p.stock > 0 ? "text-emerald-700" : "text-red-500"}`}>
                        {p.stock > 0 ? `${p.stock} left` : "Sold out"}
                      </p>
                    </div>
                  </Link>
                  <button
                    type="button"
                    disabled={p.stock <= 0}
                    onClick={() => {
                      addToCart({
                        key: p.id,
                        productId: p.id,
                        name: p.name,
                        price: p.price,
                        stock: p.stock,
                        imageUrl: p.imageUrl,
                      });
                      openCart();
                    }}
                    className="mt-3 w-full rounded-xl bg-stone-900 py-2 text-xs font-semibold text-white transition hover:bg-amber-800 disabled:bg-stone-300"
                  >
                    {p.stock > 0 ? "Add to Cart" : "Out of Stock"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Floating Filter & Sort Pill */}
      <div className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center divide-x divide-stone-700 rounded-full bg-stone-900/95 px-2 py-1.5 text-xs font-semibold text-white shadow-xl backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() => setMobileSheet("filter")}
          className="flex items-center gap-1.5 px-4 py-1.5 active:scale-95"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Filter</span>
          {activeFilterCount > 0 && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-stone-900">
              {activeFilterCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileSheet("sort")}
          className="flex items-center gap-1.5 px-4 py-1.5 active:scale-95"
        >
          <ArrowUpDown className="h-3.5 w-3.5" />
          <span>Sort</span>
          {sort && <span className="h-2 w-2 rounded-full bg-amber-400" />}
        </button>
      </div>

      {/* Mobile Animated Filter / Sort Bottom Sheet */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-300 lg:hidden ${
          mobileSheet
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
      >
        <div
          onClick={() => setMobileSheet(null)}
          className="absolute inset-0 bg-black/45 backdrop-blur-xs"
        />
        <div
          className={`absolute inset-x-0 bottom-0 max-h-[82vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl transition-transform duration-300 ease-out ${
            mobileSheet ? "translate-y-0" : "translate-y-full"
          }`}
        >
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-stone-300" />
          <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
            <h3 className="text-base font-bold text-stone-900">
              {mobileSheet === "sort" ? "Sort Products" : "Filter Products"}
            </h3>
            <button
              type="button"
              onClick={() => setMobileSheet(null)}
              className="rounded-full p-1 text-stone-500 hover:bg-stone-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {mobileSheet === "sort" ? (
            <div className="space-y-2 pb-2">
              {[
                { val: "", label: "Featured" },
                { val: "price_asc", label: "Price: Low → High" },
                { val: "price_desc", label: "Price: High → Low" },
              ].map((opt) => (
                <button
                  key={opt.val || "featured"}
                  type="button"
                  onClick={() => {
                    setSort(opt.val);
                    setMobileSheet(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-medium transition ${
                    sort === opt.val
                      ? "bg-stone-900 text-white"
                      : "bg-stone-50 text-stone-800 hover:bg-stone-100"
                  }`}
                >
                  <span>{opt.label}</span>
                  {sort === opt.val && <Check className="h-4 w-4" />}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-5">
              <label className="flex items-center justify-between rounded-xl border border-stone-200 px-4 py-3 text-sm font-semibold text-stone-800">
                <span>In Stock Only</span>
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                  className="h-4 w-4 accent-amber-700"
                />
              </label>

              {availableCategories.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold tracking-wider text-stone-500 uppercase">
                    Category
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setCategoryFilter("")}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        categoryFilter === ""
                          ? "bg-amber-700 text-white"
                          : "border border-stone-200 bg-stone-50 text-stone-700"
                      }`}
                    >
                      All Categories
                    </button>
                    {availableCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          categoryFilter === cat
                            ? "bg-amber-700 text-white"
                            : "border border-stone-200 bg-stone-50 text-stone-700"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="mb-2 text-xs font-semibold tracking-wider text-stone-500 uppercase">
                  Size
                </p>
                <div className="flex flex-wrap gap-2">
                  {SIZES.map((s) => (
                    <button
                      key={s || "all"}
                      type="button"
                      onClick={() => setSizeFilter(s)}
                      className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                        sizeFilter === s
                          ? "bg-stone-900 text-white"
                          : "border border-stone-200 bg-white text-stone-700"
                      }`}
                    >
                      {s || "All Sizes"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="rounded-xl border border-stone-300 px-4 py-3 text-xs font-semibold text-stone-700"
                  >
                    Clear All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileSheet(null)}
                  className="flex-1 rounded-xl bg-stone-900 py-3 text-sm font-semibold text-white"
                >
                  Show {filteredProducts.length} Products
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function CollectionDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="w-full px-4 py-10 sm:px-8 lg:px-14">
          <div className="h-48 animate-pulse rounded-2xl bg-stone-200" />
        </main>
      }
    >
      <CollectionDetailContent />
    </Suspense>
  );
}
