"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, ShoppingBag, Trash2, ArrowRight } from "lucide-react";
import { graphqlRequest } from "../../lib/graphql";
import { useCart } from "../../context/CartContext";

type WishlistProduct = {
  id: string;
  name: string;
  price: string;
  size: string;
  stock: number;
  imageUrl?: string | null;
};

type WishlistItem = {
  id: string;
  product: WishlistProduct;
};

export default function WishlistPage() {
  const { addToCart, openCart } = useCart();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("customer_token");
    if (!token) {
      setIsLoggedIn(false);
      setLoading(false);
      return;
    }

    graphqlRequest<{ myWishlist: WishlistItem[] }>(
      `{
        myWishlist {
          id
          product {
            id
            name
            price
            size
            stock
            imageUrl
          }
        }
      }`
    )
      .then((data) => {
        setItems(data.myWishlist || []);
      })
      .catch(() => {
        setItems([]);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  async function handleRemove(productId: string) {
    setRemovingId(productId);
    try {
      await graphqlRequest<{ toggleWishlist: { saved: boolean } }>(
        `mutation ($productId: ID!) {
          toggleWishlist(productId: $productId) {
            saved
          }
        }`,
        { productId }
      );
      setItems((prev) => {
        const next = prev.filter((item) => item.product.id !== productId);
        window.dispatchEvent(
          new CustomEvent("wishlist_change", { detail: { count: next.length } })
        );
        return next;
      });
    } catch {
      // Ignore transient errors
    } finally {
      setRemovingId(null);
    }
  }

  function handleMoveToCart(product: WishlistProduct) {
    if (product.stock <= 0) return;
    addToCart({
      key: product.id,
      productId: product.id,
      name: product.name,
      price: product.price,
      stock: product.stock,
      imageUrl: product.imageUrl || undefined,
      variantLabel: product.size || undefined,
    });
    openCart();
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
            <Heart className="h-6 w-6 fill-rose-500 text-rose-500" />
            <span>My Wishlist</span>
            {!loading && isLoggedIn && items.length > 0 && (
              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-600">
                {items.length} {items.length === 1 ? "item" : "items"}
              </span>
            )}
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Save your favorite pieces and move them to your bag anytime.
          </p>
        </div>
        <Link
          href="/"
          className="hidden items-center gap-1.5 text-sm font-medium text-stone-700 transition hover:text-stone-900 sm:inline-flex"
        >
          Continue Shopping
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, n) => (
            <div
              key={n}
              className="relative overflow-hidden rounded-2xl border border-stone-200/80 bg-white p-3 shadow-xs sm:p-4"
            >
              <div className="animate-pulse">
                <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-stone-200/80">
                  <div className="absolute right-2.5 top-2.5 h-8 w-8 rounded-full bg-white/70" />
                </div>
                <div className="mt-3 h-4 w-4/5 rounded-md bg-stone-200/80" />
                <div className="mt-2 flex items-center justify-between">
                  <div className="h-4 w-16 rounded-md bg-stone-200/80" />
                  <div className="h-4 w-12 rounded-full bg-stone-200/80" />
                </div>
                <div className="mt-3 h-9 w-full rounded-xl bg-stone-200/80" />
              </div>
            </div>
          ))}
        </div>
      ) : !isLoggedIn ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center shadow-xs">
          <Heart className="mx-auto h-10 w-10 text-stone-300" />
          <h2 className="mt-4 text-lg font-semibold text-stone-900">
            Sign in to view your wishlist
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            Save items you love and access them across devices.
          </p>
          <Link
            href="/login?redirect=/wishlist"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-stone-900 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-stone-800"
          >
            Sign In
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center shadow-xs">
          <Heart className="mx-auto h-10 w-10 text-stone-300" />
          <h2 className="mt-4 text-lg font-semibold text-stone-900">
            Your wishlist is empty
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            Tap the heart icon on any product to save it for later.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-stone-900 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-stone-800"
          >
            Explore Collection
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map(({ id, product }) => (
            <div
              key={id}
              className="group relative flex flex-col justify-between rounded-2xl border border-stone-200/80 bg-white p-3 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md sm:p-4"
            >
              <button
                type="button"
                onClick={() => handleRemove(product.id)}
                disabled={removingId === product.id}
                aria-label="Remove from wishlist"
                className="absolute right-5 top-5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-stone-500 shadow-xs backdrop-blur-xs transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>

              <Link href={`/products/${product.id}`} className="block">
                <div className="aspect-square w-full overflow-hidden rounded-xl bg-stone-100">
                  {product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-stone-400">
                      No image
                    </div>
                  )}
                </div>
                <h2 className="mt-3 line-clamp-1 text-sm font-semibold text-stone-900">
                  {product.name}
                </h2>
                <div className="mt-1 flex items-center justify-between text-xs text-stone-500">
                  <span className="font-semibold text-stone-900">
                    ${product.price}
                  </span>
                  {product.size && <span>Size: {product.size}</span>}
                </div>
              </Link>

              <button
                type="button"
                onClick={() => handleMoveToCart(product)}
                disabled={product.stock <= 0}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                {product.stock > 0 ? "Move to Cart" : "Out of Stock"}
              </button>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
