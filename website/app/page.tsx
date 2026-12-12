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
  }, []);

  function addToCart(product: Product) {
    setStatus("");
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
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3.5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-sm font-bold text-white">
              C
            </span>
            <span className="text-lg font-bold tracking-tight">CLOTHS</span>
          </Link>

          <nav className="flex items-center gap-6 text-sm font-medium text-zinc-600">
            <Link href="/" className="text-zinc-900 hover:text-zinc-900">
              Shop
            </Link>
            <Link href="/orders" className="transition hover:text-zinc-900">
              Track Orders
            </Link>
            <a
              href="#cart"
              className="flex items-center gap-2 rounded-full bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-zinc-700"
            >
              <span>Cart</span>
              <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-zinc-900">
                {totalItems}
              </span>
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <input
            placeholder="Your name"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-900"
          />
          <input
            placeholder="Search clothes..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              loadProducts(e.target.value, sizeFilter, categoryFilter);
            }}
            className="flex-1 min-w-[180px] rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-900"
          />

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              loadProducts(search, sizeFilter, categoryFilter, e.target.value);
            }}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-900"
          >
            <option value="">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>

          <div className="flex gap-1.5">
            {SIZES.map((s) => (
              <button
                key={s || "all"}
                onClick={() => {
                  setSizeFilter(s);
                  loadProducts(search, s, categoryFilter);
                }}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${sizeFilter === s
                  ? "bg-zinc-900 text-white"
                  : "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100"
                  }`}
              >
                {s || "All"}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-6 flex flex-wrap gap-1.5">
          <button
            onClick={() => {
              setCategoryFilter("");
              loadProducts(search, sizeFilter, "");
            }}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${categoryFilter === ""
              ? "bg-blue-600 text-white"
              : "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100"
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
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${categoryFilter === c.name
                ? "bg-blue-600 text-white"
                : "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100"
                }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {loading && <p className="mb-4 text-sm text-zinc-500">Loading products...</p>}
        {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p>}
        {status && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-700">{status}</p>}

        {!loading && products.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-zinc-500">
            No matching clothes found.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {products.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <Link href={`/products/${p.id}`} className="block">
                  {p.imageUrl && (
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className="mb-3 h-44 w-full rounded-lg object-cover"
                    />
                  )}
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <span className="text-lg font-semibold hover:underline">
                      {p.name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {p.category && (
                        <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                          {p.category.name}
                        </span>
                      )}
                      <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                        {p.size}
                      </span>
                    </div>
                  </div>
                  <p className="text-xl font-bold text-zinc-900">${p.price}</p>
                  <p className={`mt-1 text-xs font-medium ${p.stock > 0 ? "text-emerald-600" : "text-red-500"}`}>
                    {p.stock > 0 ? `${p.stock} in stock` : "Out of stock"}
                  </p>
                </Link>

                <button
                  onClick={() => addToCart(p)}
                  disabled={p.stock <= 0}
                  className="mt-4 w-full rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:bg-zinc-300"
                >
                  {p.stock > 0 ? "Add to Cart" : "Out of Stock"}
                </button>
              </div>
            ))}
          </div>
        )}

        <section id="cart" className="mt-10 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-bold">Shopping Cart ({totalItems})</h2>
          {cart.length === 0 ? (
            <p className="text-sm text-zinc-500">Your cart is empty. Add items above to checkout.</p>
          ) : (
            <>
              <ul className="divide-y divide-zinc-100">
                {cart.map((item) => (
                  <li key={item.product.id} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <span className="font-medium">{item.product.name}</span>
                      <span className="ml-2 text-zinc-500">(${item.product.price} each)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateCartQty(item.product.id, -1)}
                        className="h-7 w-7 rounded border border-zinc-300 hover:bg-zinc-100"
                      >
                        -
                      </button>
                      <span className="w-6 text-center font-medium">{item.quantity}</span>
                      <button
                        onClick={() => updateCartQty(item.product.id, 1)}
                        className="h-7 w-7 rounded border border-zinc-300 hover:bg-zinc-100"
                      >
                        +
                      </button>
                      <span className="w-16 text-right font-semibold">
                        ${(Number(item.product.price) * item.quantity).toFixed(2)}
                      </span>
                      <button
                        onClick={() => removeFromCart(item.product.id)}
                        className="ml-2 text-xs text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between border-t border-zinc-200 pt-4">
                <p className="text-base font-bold">Total: ${total.toFixed(2)}</p>
                <button
                  onClick={checkout}
                  disabled={checkingOut}
                  className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:bg-emerald-300"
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
