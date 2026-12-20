"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { graphqlRequest } from "@/lib/graphql";
import { optimizeImage } from "@/lib/image";
import { useCart } from "@/context/CartContext";

type Product = {
    id: string;
    name: string;
    price: string;
    stock: number;
    imageUrl: string;
};

type Collection = {
    id: string;
    name: string;
    slug: string;
    description: string;
    products: Product[];
};

export function CollectionSection({ slug }: { slug: string }) {
    const { addToCart, openCart } = useCart();
    const [collection, setCollection] = useState<Collection | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        graphqlRequest<{ collection: Collection | null }>(
            `query ($slug: String!) {
        collection(slug: $slug) {
          id name slug description
          products { id name price stock imageUrl }
        }
      }`,
            { slug }
        )
            .then((data) => setCollection(data.collection))
            .catch(() => { })
            .finally(() => setLoading(false));
    }, [slug]);

    if (loading) {
        return (
            <section className="my-10">
                <div className="mb-4 flex items-end justify-between">
                    <div className="h-7 w-40 animate-pulse rounded bg-stone-200/80" />
                    <div className="h-4 w-16 animate-pulse rounded bg-stone-200/80" />
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, idx) => (
                        <div
                            key={idx}
                            className="animate-pulse rounded-2xl border border-stone-200/80 bg-white p-3"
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

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {collection.products.slice(0, 4).map((p) => (
                    <div
                        key={p.id}
                        className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-3"
                    >
                        <Link href={`/products/${p.id}`}>
                            {p.imageUrl && (
                                <img
                                    src={optimizeImage(p.imageUrl, 500)}
                                    alt={p.name}
                                    loading="lazy"
                                    decoding="async"
                                    className="aspect-square w-full rounded-xl bg-stone-100 object-contain"
                                />
                            )}
                            <h3 className="mt-2 line-clamp-1 text-sm font-semibold text-stone-900">
                                {p.name}
                            </h3>
                            <p className="mt-0.5 text-sm font-bold text-stone-900">${p.price}</p>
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
                            className="mt-3 w-full rounded-xl bg-stone-900 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:bg-stone-300"
                        >
                            {p.stock > 0 ? "Add to Cart" : "Out of Stock"}
                        </button>
                    </div>
                ))}
            </div>
        </section>
    );
}