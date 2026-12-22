"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown, Check, Search, SlidersHorizontal, X } from "lucide-react";
import { graphqlRequest } from "@/lib/graphql";
import {
  GET_CATEGORIES,
  GET_COLLECTION_META,
  GET_PAGINATED_COLLECTION_PRODUCTS,
} from "@/lib/queries";
import { ProductCard, type ProductCardData } from "@/components/ProductCard";
import { Loader } from "@/components/Loader";

type CollectionMeta = {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
};

const SIZES = ["", "S", "M", "L", "XL"];
const DISCOUNT_OPTIONS = [
  { val: "", label: "All Products" },
  { val: "10", label: "Min. 10% Off" },
  { val: "20", label: "Min. 20% Off" },
  { val: "30", label: "Min. 30% Off" },
  { val: "50", label: "Min. 50% Off" },
];
const ALLOWED_DISCOUNT_VALUES = new Set(["10", "20", "30", "50"]);

function CollectionDetailContent() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [collectionMeta, setCollectionMeta] = useState<CollectionMeta | null>(null);
  const [products, setProducts] = useState<ProductCardData[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrev, setHasPrev] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [filtering, setFiltering] = useState(true);
  const [mobileSheet, setMobileSheet] = useState<"filter" | "sort" | null>(null);

  const search = searchParams.get("search") || "";
  const sizeFilter = searchParams.get("size") || "";
  const categoryFilter = searchParams.get("category") || "";
  const sort = searchParams.get("sort") || "";
  const inStockOnly = searchParams.get("inStock") === "1";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const rawDiscount = searchParams.get("minDiscount") || "";
  const minDiscount = ALLOWED_DISCOUNT_VALUES.has(rawDiscount) ? rawDiscount : "";
  const currentPage = Math.max(1, Number(searchParams.get("page") || "1") || 1);

  function setFilterParam(updates: Record<string, string | null>, resetPage = true) {
    const params = new URLSearchParams(searchParams.toString());
    if (resetPage) params.delete("page");
    for (const [k, v] of Object.entries(updates)) {
      if (v) params.set(k, v);
      else params.delete(k);
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function setPage(nextPage: number) {
    setFilterParam({ page: nextPage > 1 ? String(nextPage) : null }, false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function setSearch(val: string) {
    setFilterParam({ search: val || null });
  }
  function setSizeFilter(val: string) {
    setFilterParam({ size: val || null });
  }
  function setCategoryFilter(val: string) {
    setFilterParam({ category: val || null });
  }
  function setSort(val: string) {
    setFilterParam({ sort: val || null });
  }
  function setInStockOnly(val: boolean) {
    setFilterParam({ inStock: val ? "1" : null });
  }
  function setPriceRange(min: string, max: string) {
    setFilterParam({ minPrice: min || null, maxPrice: max || null });
  }
  function setMinDiscount(val: string) {
    setFilterParam({ minDiscount: val && ALLOWED_DISCOUNT_VALUES.has(val) ? val : null });
  }
  function clearAllFilters() {
    router.replace(pathname, { scroll: false });
  }

  // Load collection metadata + available categories once per slug
  useEffect(() => {
    let cancelled = false;
    setLoadingMeta(true);

    const metaPromise =
      slug === "all"
        ? Promise.resolve({
            id: "all",
            name: "All Products",
            description: "Explore every piece in our store with filters, sizes, and sorting.",
            imageUrl: "",
          })
        : graphqlRequest<{ collection: CollectionMeta | null }>(
            GET_COLLECTION_META,
            { slug }
          ).then((d) => d.collection);

    const catPromise = graphqlRequest<{ categories: { name: string }[] }>(
      GET_CATEGORIES
    )
      .then((d) => (d.categories || []).map((c) => c.name))
      .catch(() => [] as string[]);

    Promise.all([metaPromise, catPromise])
      .then(([meta, cats]) => {
        if (cancelled) return;
        setCollectionMeta(meta);
        setCategories(cats);
      })
      .finally(() => {
        if (!cancelled) setLoadingMeta(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  // Fetch paginated, filtered & sorted products from backend whenever URL filters or page change
  useEffect(() => {
    let cancelled = false;
    setFiltering(true);

    graphqlRequest<{
      paginatedCollectionProducts: {
        items: ProductCardData[];
        totalCount: number;
        page: number;
        totalPages: number;
        hasNext: boolean;
        hasPrev: boolean;
      };
    }>(GET_PAGINATED_COLLECTION_PRODUCTS, {
      slug,
      search: search || undefined,
      size: sizeFilter || undefined,
      category: categoryFilter || undefined,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      minDiscount: minDiscount ? Number(minDiscount) : undefined,
      inStockOnly: inStockOnly || undefined,
      sort: sort || undefined,
      page: currentPage,
      perPage: 12,
    })
      .then((data) => {
        if (cancelled) return;
        const res = data.paginatedCollectionProducts;
        setProducts(res?.items || []);
        setTotalCount(res?.totalCount || 0);
        setTotalPages(res?.totalPages || 1);
        setHasNext(Boolean(res?.hasNext));
        setHasPrev(Boolean(res?.hasPrev));
      })
      .catch(() => {
        if (!cancelled) {
          setProducts([]);
          setTotalCount(0);
          setTotalPages(1);
          setHasNext(false);
          setHasPrev(false);
        }
      })
      .finally(() => {
        if (!cancelled) setFiltering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, search, sizeFilter, categoryFilter, minPrice, maxPrice, minDiscount, inStockOnly, sort, currentPage]);

  if (loadingMeta) {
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

  if (!collectionMeta) {
    return (
      <main className="w-full px-4 py-16 text-center sm:px-8 lg:px-14">
        <h1 className="text-2xl font-bold">Collection not found</h1>
        <Link href="/collections" className="mt-4 inline-block text-sm underline">
          Back to Collections
        </Link>
      </main>
    );
  }

  const activeFilterCount =
    (search ? 1 : 0) +
    (sizeFilter ? 1 : 0) +
    (categoryFilter ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (minDiscount ? 1 : 0) +
    (minPrice || maxPrice ? 1 : 0);
  const hasActiveFilter = activeFilterCount > 0 || Boolean(sort);

  return (
    <main className="w-full px-4 py-8 pb-20 sm:px-8 lg:px-14 lg:pb-12">
      {/* Collection Banner */}
      <div className="mb-8 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
        {collectionMeta.imageUrl && (
          <img
            src={collectionMeta.imageUrl}
            alt={collectionMeta.name}
            className="h-48 w-full object-cover sm:h-64"
          />
        )}
        <div className="flex flex-wrap items-end justify-between gap-3 p-6">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-stone-900">
              {collectionMeta.name}
            </h1>
            {collectionMeta.description && (
              <p className="mt-1.5 text-sm text-stone-600">{collectionMeta.description}</p>
            )}
          </div>
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-stone-500 sm:text-sm">
            {filtering && <Loader size="sm" />}
            {totalCount} {totalCount === 1 ? "product" : "products"}
          </span>
        </div>
      </div>

      {/* Mobile Search Bar */}
      <div className="relative mb-4 lg:hidden">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input
          placeholder={`Search in ${collectionMeta.name}...`}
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

          {categories.length > 0 && (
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
                {categories.map((cat) => (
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

          <div className="border-t border-stone-100 pt-4">
            <p className="mb-2 text-xs font-semibold tracking-wider text-stone-500 uppercase">
              Price Range ($)
            </p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                placeholder="Min"
                value={minPrice}
                onChange={(e) => setPriceRange(e.target.value, maxPrice)}
                className="w-1/2 rounded-lg border border-stone-200 bg-stone-50/70 px-2.5 py-1.5 text-xs outline-none focus:border-stone-900 focus:bg-white"
              />
              <span className="text-xs text-stone-400">–</span>
              <input
                type="number"
                min={0}
                placeholder="Max"
                value={maxPrice}
                onChange={(e) => setPriceRange(minPrice, e.target.value)}
                className="w-1/2 rounded-lg border border-stone-200 bg-stone-50/70 px-2.5 py-1.5 text-xs outline-none focus:border-stone-900 focus:bg-white"
              />
            </div>
          </div>

          <div className="border-t border-stone-100 pt-4">
            <p className="mb-2 text-xs font-semibold tracking-wider text-stone-500 uppercase">
              Discount
            </p>
            <div className="space-y-1.5 text-xs">
              {DISCOUNT_OPTIONS.map((opt) => (
                <button
                  key={opt.val || "all-deals"}
                  type="button"
                  onClick={() => setMinDiscount(minDiscount === opt.val ? "" : opt.val)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-medium transition ${
                    minDiscount === opt.val
                      ? "bg-stone-900 text-white"
                      : "text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  <span>{opt.label}</span>
                  {minDiscount === opt.val && <Check className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right: Product Grid */}
        <div className="min-w-0 flex-1">
          {hasActiveFilter && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {[
                search ? { key: "search", label: `Search: "${search}"`, clear: () => setSearch("") } : null,
                categoryFilter ? { key: "category", label: `Category: ${categoryFilter}`, clear: () => setCategoryFilter("") } : null,
                sizeFilter ? { key: "size", label: `Size: ${sizeFilter}`, clear: () => setSizeFilter("") } : null,
                inStockOnly ? { key: "inStock", label: "In Stock Only", clear: () => setInStockOnly(false) } : null,
                minPrice || maxPrice
                  ? {
                      key: "price",
                      label: `Price: $${minPrice || "0"} – $${maxPrice || "∞"}`,
                      clear: () => setPriceRange("", ""),
                    }
                  : null,
                minDiscount
                  ? {
                      key: "discount",
                      label: `Min. ${minDiscount}% Off`,
                      clear: () => setMinDiscount(""),
                    }
                  : null,
                sort
                  ? {
                      key: "sort",
                      label: `Sort: ${sort === "price_asc" ? "Low → High" : "High → Low"}`,
                      clear: () => setSort(""),
                    }
                  : null,
              ]
                .filter((chip): chip is NonNullable<typeof chip> => Boolean(chip))
                .map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.clear}
                    className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-medium text-stone-800 shadow-2xs transition hover:border-stone-900 hover:bg-stone-50"
                  >
                    <span>{chip.label}</span>
                    <X className="h-3.5 w-3.5 text-stone-500" />
                  </button>
                ))}
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-2 py-1 text-xs font-semibold text-amber-800 hover:underline"
              >
                Clear all
              </button>
            </div>
          )}

          {filtering && products.length === 0 ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="animate-pulse rounded-2xl border border-stone-200/80 bg-white p-3 sm:p-4"
                >
                  <div className="mb-3 aspect-square w-full rounded-xl bg-stone-200/80" />
                  <div className="h-4 w-3/4 rounded bg-stone-200/80" />
                  <div className="mt-2 h-5 w-16 rounded bg-stone-200/80" />
                  <div className="mt-3 h-9 w-full rounded-xl bg-stone-200/80" />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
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
            <>
              <div className={`grid grid-cols-2 gap-4 sm:grid-cols-3 transition-opacity ${filtering ? "opacity-60" : "opacity-100"}`}>
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-6">
                  <p className="text-xs font-medium text-stone-500">
                    Page {currentPage} of {totalPages} ({totalCount} products)
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!hasPrev}
                      onClick={() => setPage(currentPage - 1)}
                      className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 transition hover:border-stone-900 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Previous
                    </button>
                    {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setPage(pageNum)}
                        className={`h-8 min-w-8 rounded-xl px-2.5 text-xs font-semibold transition ${
                          pageNum === currentPage
                            ? "bg-stone-900 text-white"
                            : "border border-stone-200 bg-white text-stone-700 hover:border-stone-900"
                        }`}
                      >
                        {pageNum}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={!hasNext}
                      onClick={() => setPage(currentPage + 1)}
                      className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 transition hover:border-stone-900 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Floating Filter & Sort Bar */}
      <div className="fixed bottom-4 left-1/2 z-40 grid w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 grid-cols-2 divide-x divide-stone-700 rounded-2xl bg-stone-900/95 text-sm font-semibold text-white shadow-2xl ring-1 ring-white/10 backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() => setMobileSheet("filter")}
          className="flex min-h-[50px] items-center justify-center gap-2 px-5 py-3 transition active:scale-95"
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>Filter</span>
          {activeFilterCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 text-[11px] font-bold text-stone-900">
              {activeFilterCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileSheet("sort")}
          className="flex min-h-[50px] items-center justify-center gap-2 px-5 py-3 transition active:scale-95"
        >
          <ArrowUpDown className="h-4 w-4" />
          <span>Sort</span>
          {sort && <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />}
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
              aria-label="Close"
              className="flex h-10 w-10 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100"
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

              {categories.length > 0 && (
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
                    {categories.map((cat) => (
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

              <div>
                <p className="mb-2 text-xs font-semibold tracking-wider text-stone-500 uppercase">
                  Price Range ($)
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    placeholder="Min $"
                    value={minPrice}
                    onChange={(e) => setPriceRange(e.target.value, maxPrice)}
                    className="w-1/2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none focus:border-stone-900 focus:bg-white"
                  />
                  <span className="text-xs text-stone-400">–</span>
                  <input
                    type="number"
                    min={0}
                    placeholder="Max $"
                    value={maxPrice}
                    onChange={(e) => setPriceRange(minPrice, e.target.value)}
                    className="w-1/2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none focus:border-stone-900 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold tracking-wider text-stone-500 uppercase">
                  Discount
                </p>
                <div className="flex flex-wrap gap-2">
                  {DISCOUNT_OPTIONS.map((opt) => (
                    <button
                      key={opt.val || "all-deals"}
                      type="button"
                      onClick={() => setMinDiscount(minDiscount === opt.val ? "" : opt.val)}
                      className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                        minDiscount === opt.val
                          ? "bg-stone-900 text-white"
                          : "border border-stone-200 bg-stone-50 text-stone-700"
                      }`}
                    >
                      {opt.label}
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
                  Show {totalCount} Products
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
