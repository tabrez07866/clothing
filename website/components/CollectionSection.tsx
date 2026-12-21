"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { graphqlRequest } from "@/lib/graphql";
import { ProductCard, type ProductCardData } from "@/components/ProductCard";

type Collection = {
  id: string;
  name: string;
  slug: string;
  description: string;
  products: ProductCardData[];
};

export function CollectionSection({ slug }: { slug: string }) {
  const [collection, setCollection] = useState<Collection | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    graphqlRequest<{ collection: Collection | null }>(
      `query ($slug: String!) {
        collection(slug: $slug) {
          id name slug description
          products { id name price compareAtPrice size stock imageUrl category { name } }
        }
      }`,
      { slug }
    )
      .then((data) => setCollection(data.collection))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <section className="my-10">
        <div className="mb-4 flex items-end justify-between">
          <div className="h-7 w-40 animate-pulse rounded bg-stone-200/80" />
          <div className="h-4 w-16 animate-pulse rounded bg-stone-200/80" />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="animate-pulse rounded-2xl border border-stone-200/80 bg-white p-3 sm:p-4"
            >
              <div className="aspect-square w-full rounded-xl bg-stone-200/80" />
              <div className="mt-2 h-4 w-3/4 rounded bg-stone-200/80" />
              <div className="mt-1.5 h-4 w-16 rounded bg-stone-200/80" />
              <div className="mt-3 h-8 w-full rounded-xl bg-stone-200/80" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (!collection || collection.products.length === 0) return null;

  return (
    <section className="my-10">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-stone-900">
            {collection.name}
          </h2>
          {collection.description && (
            <p className="mt-1 text-sm text-stone-500">{collection.description}</p>
          )}
        </div>
        <Link
          href={`/collections/${collection.slug}`}
          className="text-sm font-semibold text-amber-800 hover:underline"
        >
          View All →
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {collection.products.slice(0, 4).map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}
