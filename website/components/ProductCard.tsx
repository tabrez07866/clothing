"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { Loader } from "@/components/Loader";
import { optimizeImage } from "@/lib/image";
import { trackEvent } from "@/lib/analytics";

export type ProductCardData = {
  id: string;
  name: string;
  price: string;
  compareAtPrice?: string | null;
  size?: string;
  stock: number;
  imageUrl?: string | null;
  category?: { name: string } | null;
};

export function ProductCard({ product }: { product: ProductCardData }) {
  const { addToCart, openCart } = useCart();
  const { isWishlisted, isToggling, toggleWishlist } = useWishlist();
  const [added, setAdded] = useState(false);

  const saved = isWishlisted(product.id);
  const toggling = isToggling(product.id);
  const priceNum = Number(product.price);
  const compareNum = product.compareAtPrice ? Number(product.compareAtPrice) : 0;
  const discountPct =
    compareNum > priceNum ? Math.round(((compareNum - priceNum) / compareNum) * 100) : 0;

  function handleAdd() {
    if (product.stock <= 0) return;
    setAdded(true);
    setTimeout(() => setAdded(false), 900);
    addToCart({
      key: product.id,
      productId: product.id,
      name: product.name,
      price: product.price,
      stock: product.stock,
      imageUrl: product.imageUrl || undefined,
    });
    trackEvent("add_to_cart", {
      currency: "USD",
      value: Number(product.price),
      items: [
        {
          item_id: product.id,
          item_name: product.name,
          item_category: product.category?.name,
          price: Number(product.price),
          quantity: 1,
        },
      ],
    });
    openCart();
  }

  return (
    <div className="group relative flex flex-col justify-between rounded-2xl border border-stone-200/80 bg-white p-3 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-4">
      {discountPct > 0 && (
        <span className="absolute left-5 top-5 z-10 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-xs sm:text-[11px]">
          {discountPct}% OFF
        </span>
      )}
      <button
        type="button"
        onClick={() => toggleWishlist(product)}
        disabled={toggling}
        aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
        className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-stone-700 shadow-xs backdrop-blur-xs transition hover:scale-105 hover:bg-white disabled:cursor-wait"
      >
        {toggling ? (
          <Loader size="sm" />
        ) : (
          <Heart
            className={`h-4 w-4 transition ${
              saved ? "fill-rose-500 text-rose-500" : "text-stone-600"
            }`}
          />
        )}
      </button>

      <Link href={`/products/${product.id}`} className="block">
        {product.imageUrl && (
          <div className="mb-3 overflow-hidden rounded-xl bg-stone-100">
            <img
              src={optimizeImage(product.imageUrl, 500)}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className="aspect-square w-full object-contain transition-transform duration-300 group-hover:scale-105"
            />
          </div>
        )}
        <div className="mb-1.5 flex flex-wrap items-center gap-1">
          {product.category?.name && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 sm:text-xs">
              {product.category.name}
            </span>
          )}
          {product.size && (
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700 sm:text-xs">
              {product.size}
            </span>
          )}
        </div>
        <h3 className="line-clamp-1 font-[family-name:var(--font-display)] text-sm font-semibold text-stone-900 group-hover:underline sm:text-lg">
          {product.name}
        </h3>
        <div className="mt-1 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <p className="text-base font-bold text-stone-900 sm:text-xl">
              ${product.price}
            </p>
            {discountPct > 0 && (
              <span className="text-xs text-stone-400 line-through sm:text-sm">
                ${product.compareAtPrice}
              </span>
            )}
          </div>
          <p
            className={`text-[11px] font-medium sm:text-xs ${
              product.stock > 0 ? "text-emerald-700" : "text-red-500"
            }`}
          >
            {product.stock > 0 ? `${product.stock} left` : "Sold out"}
          </p>
        </div>
      </Link>

      <button
        type="button"
        onClick={handleAdd}
        disabled={product.stock <= 0}
        className={`mt-3 min-h-[42px] w-full rounded-xl px-3 py-2.5 text-xs font-semibold text-white transition active:scale-95 sm:mt-4 sm:text-sm ${
          added
            ? "bg-emerald-600"
            : "bg-stone-900 hover:bg-amber-800 disabled:cursor-not-allowed disabled:bg-stone-300"
        }`}
      >
        {product.stock <= 0 ? "Out of Stock" : added ? "Added ✓" : "Add to Cart"}
      </button>
    </div>
  );
}
