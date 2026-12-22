"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ProductCard, ProductCardData } from "@/components/ProductCard";

const STORAGE_KEY = "hautecloth_recently_viewed";
const MAX_ITEMS = 8;

export function recordRecentlyViewed(product: ProductCardData) {
  if (typeof window === "undefined" || !product?.id) return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const prev: ProductCardData[] = raw ? JSON.parse(raw) : [];
    const next = [
      {
        id: product.id,
        name: product.name,
        price: product.price,
        compareAtPrice: product.compareAtPrice ?? null,
        size: product.size,
        stock: product.stock,
        imageUrl: product.imageUrl ?? null,
        category: product.category ?? null,
      },
      ...prev.filter((p) => p.id !== product.id),
    ].slice(0, MAX_ITEMS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function RecentlyViewedSection({ excludeId }: { excludeId?: string }) {
  const [items, setItems] = useState<ProductCardData[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed: ProductCardData[] = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      setItems(
        parsed
          .filter((p) => p?.id && p.id !== excludeId)
          .slice(0, 4)
      );
    } catch {
      // Ignore malformed storage
    }
  }, [excludeId]);

  if (items.length === 0) return null;

  return (
    <section className="mt-12 border-t border-stone-200 pt-10">
      <div className="mb-5 flex items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-amber-800 uppercase">
            Picked Up Where You Left Off
          </p>
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-stone-900">
            Recently Viewed
          </h2>
        </div>
        <Link
          href="/collections/all"
          className="text-sm font-semibold text-stone-800 transition hover:text-amber-800 hover:underline"
        >
          Shop All →
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}
