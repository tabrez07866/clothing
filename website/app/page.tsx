"use client";
import { graphqlRequest } from "@/lib/graphql";
import Link from "next/link";
import { useEffect, useState } from "react";

type Product = {
  id: string;
  name: string;
  price: string;
  size: string;
  stock: number;
  imageUrl: string;
  category?: { name: string } | null;
};
type CartItem = { product: Product; quantity: number };

const SIZES = ["", "S", "M", "L", "XL"];

export default function ShopPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sizeFilter, setSizeFilter] = useState("");
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sort, setSort] = useState("");
  const [desktopSlides, setDesktopSlides] = useState<string[]>([]);
  const [mobileSlides, setMobileSlides] = useState<string[]>([]);
  const [slideIndex, setSlideIndex] = useState(0);
  const [addedId, setAddedId] = useState<string | null>(null);

  async function loadProducts(searchValue = search, sizeValue = sizeFilter, categoryValue = categoryFilter, sortValue = sort) {
    try {
      setLoading(true);
      setError("");
      const data = await graphqlRequest<{ products: Product[] }>(
        `query ($search: String, $size: String, $category: String,$sort:String) {
          products(search: $search, size: $size,category: $category,sort:$sort) { id name price size stock imageUrl category { name } }
        }`,
        {
          search: searchValue || undefined,
          size: sizeValue || undefined,
          category: categoryValue || undefined,
          sort: sortValue || undefined,
        }
      );
      setProducts(data.products);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load products");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
    graphqlRequest<{ categories: { id: string; name: string }[] }>(
      `{ categories { id name } }`
    ).then((data) => setCategories(data.categories));

    graphqlRequest<{ shopMeta: { key: string; value: string }[] }>(
      `{ shopMeta(keys: ["banner_slider"]) { key value } }`
    )
      .then((data) => {
        const entry = data.shopMeta?.[0];
        if (entry?.value) {
          const parsed: Record<string, string> =
            typeof entry.value === "string" ? JSON.parse(entry.value) : entry.value;
          const keys = Object.keys(parsed).sort();
          setDesktopSlides(
            keys
              .filter((k) => k.startsWith("desktop") || k.startsWith("deskop"))
              .map((k) => parsed[k])
              .filter(Boolean)
          );
          setMobileSlides(
            keys
              .filter((k) => k.startsWith("mobile"))
              .map((k) => parsed[k])
              .filter(Boolean)
          );
        }
      })
      .catch(() => {});
  }, []);

  const totalSlides = Math.max(desktopSlides.length, mobileSlides.length);

  useEffect(() => {
    if (totalSlides <= 1) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % totalSlides);
    }, 4000);
    return () => clearInterval(timer);
  }, [totalSlides]);

  function addToCart(product: Product) {
    setStatus("");
    setAddedId(product.id);
    setTimeout(() => setAddedId((curr) => (curr === product.id ? null : curr)), 900);
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: Math.min(item.quantity + 1, product.stock) }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  function updateCartQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: Math.min(item.quantity + delta, item.product.stock) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function removeFromCart(productId: string) {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  }

  async function checkout() {
    try {
      setCheckingOut(true);
      setError("");
      for (const item of cart) {
        for (let i = 0; i < item.quantity; i++) {
          await graphqlRequest(
            `mutation ($productId: ID!, $customerName: String) {
              createOrder(productId: $productId, customerName: $customerName) { order { id } }
            }`,
            { productId: item.product.id, customerName: customerName || "Guest" }
          );
        }
      }
      setCart([]);
      setStatus("Order placed successfully!");
      loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setCheckingOut(false);
    }
  }

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900">
      <div className="bg-stone-900 px-4 py-1.5 text-center text-[11px] font-medium tracking-wider text-stone-200 uppercase">
        New Season Drop · Free Express Shipping Available
      </div>

      <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-[#FAF8F5]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-900 font-[family-name:var(--font-display)] text-sm font-bold text-amber-200">
              H
            </span>
            <span className="font-[family-name:var(--font-display)] text-lg font-bold tracking-wide sm:text-xl">
              HAUTECLOTH
            </span>
          </Link>

          <nav className="flex items-center gap-3 text-xs font-medium text-stone-600 sm:gap-6 sm:text-sm">
            <Link href="/" className="hidden text-stone-900 sm:inline-block">
              Shop
            </Link>
            <Link href="/orders" className="rounded-full px-2.5 py-1 transition hover:bg-stone-200/60 hover:text-stone-900">
              Orders
            </Link>
            <a
              href="#cart"
              className="flex items-center gap-2 rounded-full bg-stone-900 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-amber-800 sm:px-4 sm:text-sm"
            >
              <span>Cart</span>
              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[11px] font-bold text-stone-900">
                {totalItems}
              </span>
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8">
        {loading && totalSlides === 0 && (
          <div className="mb-6 h-44 w-full animate-pulse rounded-2xl bg-stone-200/80 sm:mb-8 sm:h-64" />
        )}
        {totalSlides > 0 && (
          <section className="relative mb-6 overflow-hidden rounded-2xl bg-stone-900 shadow-md sm:mb-8">
            {desktopSlides.length > 0 && (
              <img
                src={desktopSlides[slideIndex % desktopSlides.length]}
                alt={`Banner ${slideIndex + 1}`}
                className="hidden h-auto w-full sm:block"
              />
            )}
            {mobileSlides.length > 0 && (
              <img
                src={mobileSlides[slideIndex % mobileSlides.length]}
                alt={`Banner ${slideIndex + 1}`}
                className="block h-auto w-full sm:hidden"
              />
            )}

            {totalSlides > 1 && (
              <>
                <button
                  onClick={() => setSlideIndex((prev) => (prev - 1 + totalSlides) % totalSlides)}
                  aria-label="Previous slide"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-full bg-black/45 px-2.5 py-1 text-base text-white backdrop-blur-sm transition hover:bg-black/75 sm:left-4 sm:px-3 sm:py-1.5 sm:text-lg"
                >
                  ‹
                </button>
                <button
                  onClick={() => setSlideIndex((prev) => (prev + 1) % totalSlides)}
                  aria-label="Next slide"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-black/45 px-2.5 py-1 text-base text-white backdrop-blur-sm transition hover:bg-black/75 sm:right-4 sm:px-3 sm:py-1.5 sm:text-lg"
                >
                  ›
                </button>
                <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2">
                  {Array.from({ length: totalSlides }).map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSlideIndex(idx)}
                      aria-label={`Slide ${idx + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        idx === slideIndex ? "w-6 bg-white" : "w-2 bg-white/55 hover:bg-white/85"
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        <div className="mb-4 flex flex-col gap-2.5 sm:mb-5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <div className="flex gap-2">
            <input
              placeholder="Your name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-1/2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm shadow-xs outline-none transition focus:border-stone-900 sm:w-40"
            />
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                loadProducts(search, sizeFilter, categoryFilter, e.target.value);
              }}
              className="w-1/2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm shadow-xs outline-none transition focus:border-stone-900 sm:w-auto"
            >
              <option value="">Newest</option>
              <option value="price_asc">Price: Low → High</option>
              <option value="price_desc">Price: High → Low</option>
            </select>
          </div>

          <input
            placeholder="Search clothes..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              loadProducts(e.target.value, sizeFilter, categoryFilter);
            }}
            className="flex-1 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm shadow-xs outline-none transition focus:border-stone-900"
          />

          <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {SIZES.map((s) => (
              <button
                key={s || "all"}
                onClick={() => {
                  setSizeFilter(s);
                  loadProducts(search, s, categoryFilter);
                }}
                className={`shrink-0 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                  sizeFilter === s
                    ? "bg-stone-900 text-white shadow-xs"
                    : "border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
                }`}
              >
                {s || "All Sizes"}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => {
              setCategoryFilter("");
              loadProducts(search, sizeFilter, "");
            }}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition sm:text-sm ${
              categoryFilter === ""
                ? "bg-amber-700 text-white shadow-xs"
                : "border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
            }`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setCategoryFilter(c.name);
                loadProducts(search, sizeFilter, c.name);
              }}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition sm:text-sm ${
                categoryFilter === c.name
                  ? "bg-amber-700 text-white shadow-xs"
                  : "border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
        {status && <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700">{status}</p>}

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="animate-pulse rounded-2xl border border-stone-200/80 bg-white p-3 sm:p-4"
              >
                <div className="mb-3 aspect-square w-full rounded-xl bg-stone-200/80" />
                <div className="mb-2 flex gap-1.5">
                  <div className="h-4 w-14 rounded-full bg-stone-200/80" />
                  <div className="h-4 w-8 rounded-full bg-stone-200/80" />
                </div>
                <div className="h-5 w-3/4 rounded bg-stone-200/80" />
                <div className="mt-2 flex items-center justify-between">
                  <div className="h-6 w-16 rounded bg-stone-200/80" />
                  <div className="h-4 w-12 rounded bg-stone-200/80" />
                </div>
                <div className="mt-3 h-9 w-full rounded-xl bg-stone-200/80 sm:mt-4 sm:h-10" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
            No matching clothes found.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3">
            {products.map((p) => (
              <div
                key={p.id}
                className="group flex flex-col justify-between rounded-2xl border border-stone-200/80 bg-white p-3 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-4"
              >
                <Link href={`/products/${p.id}`} className="block">
                  {p.imageUrl && (
                    <div className="mb-3 overflow-hidden rounded-xl bg-stone-100">
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="aspect-square w-full object-contain transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                  )}
                  <div className="mb-1.5 flex flex-wrap items-center gap-1">
                    {p.category && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 sm:text-xs">
                        {p.category.name}
                      </span>
                    )}
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700 sm:text-xs">
                      {p.size}
                    </span>
                  </div>
                  <h3 className="line-clamp-1 font-[family-name:var(--font-display)] text-sm font-semibold text-stone-900 group-hover:underline sm:text-lg">
                    {p.name}
                  </h3>
                  <div className="mt-1 flex items-center justify-between">
                    <p className="text-base font-bold text-stone-900 sm:text-xl">${p.price}</p>
                    <p className={`text-[11px] font-medium sm:text-xs ${p.stock > 0 ? "text-emerald-700" : "text-red-500"}`}>
                      {p.stock > 0 ? `${p.stock} left` : "Sold out"}
                    </p>
                  </div>
                </Link>

                <button
                  onClick={() => addToCart(p)}
                  disabled={p.stock <= 0}
                  className={`mt-3 w-full rounded-xl px-3 py-2 text-xs font-semibold text-white transition active:scale-95 sm:mt-4 sm:py-2.5 sm:text-sm ${
                    addedId === p.id
                      ? "bg-emerald-600"
                      : "bg-stone-900 hover:bg-amber-800 disabled:cursor-not-allowed disabled:bg-stone-300"
                  }`}
                >
                  {p.stock <= 0 ? "Out of Stock" : addedId === p.id ? "Added ✓" : "Add to Cart"}
                </button>
              </div>
            ))}
          </div>
        )}

        <section id="cart" className="mt-10 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-4 font-[family-name:var(--font-display)] text-xl font-bold">
            Shopping Cart ({totalItems})
          </h2>
          {cart.length === 0 ? (
            <p className="text-sm text-stone-500">Your cart is empty. Tap any item above to add it.</p>
          ) : (
            <>
              <ul className="divide-y divide-stone-100">
                {cart.map((item) => (
                  <li key={item.product.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <div>
                      <span className="font-semibold text-stone-900">{item.product.name}</span>
                      <span className="ml-2 text-xs text-stone-500">(${item.product.price})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateCartQty(item.product.id, -1)}
                        className="h-7 w-7 rounded-lg border border-stone-300 hover:bg-stone-100"
                      >
                        -
                      </button>
                      <span className="w-5 text-center font-semibold">{item.quantity}</span>
                      <button
                        onClick={() => updateCartQty(item.product.id, 1)}
                        className="h-7 w-7 rounded-lg border border-stone-300 hover:bg-stone-100"
                      >
                        +
                      </button>
                      <span className="w-16 text-right font-bold">
                        ${(Number(item.product.price) * item.quantity).toFixed(2)}
                      </span>
                      <button
                        onClick={() => removeFromCart(item.product.id)}
                        className="ml-1 text-xs font-medium text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between border-t border-stone-200 pt-4">
                <p className="text-base font-bold sm:text-lg">Total: ${total.toFixed(2)}</p>
                <button
                  onClick={checkout}
                  disabled={checkingOut}
                  className="rounded-xl bg-amber-700 px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-800 disabled:bg-amber-300"
                >
                  {checkingOut ? "Placing Order..." : "Checkout"}
                </button>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
