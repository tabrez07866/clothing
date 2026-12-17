"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { graphqlRequest } from "@/lib/graphql";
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
    description: string;
    imageUrl: string;
    products: Product[];
};

function CollectionDetailContent() {
    const { slug } = useParams<{ slug: string }>();
    const { addToCart, openCart } = useCart();
    const [collection, setCollection] = useState<Collection | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        graphqlRequest<{ collection: Collection | null }>(
            `query ($slug: String!) {
        collection(slug: $slug) {
          id name description imageUrl
          products { id name price stock imageUrl }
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
                <div className="h-48 animate-pulse rounded-2xl bg-stone-200" />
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

    return (
        <main className="w-full px-4 py-10 sm:px-8 lg:px-14">
            <div className="mb-8 overflow-hidden rounded-2xl border border-stone-200 bg-white">
                {collection.imageUrl && (
                    <img
                        src={collection.imageUrl}
                        alt={collection.name}
                        className="h-56 w-full object-cover sm:h-72"
                    />
                )}
                <div className="p-6">
                    <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-stone-900">
                        {collection.name}
                    </h1>
                    {collection.description && (
                        <p className="mt-2 text-sm text-stone-600">{collection.description}</p>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {collection.products.map((p) => (
                    <div
                        key={p.id}
                        className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-3"
                    >
                        <Link href={`/products/${p.id}`}>
                            {p.imageUrl && (
                                <img
                                    src={p.imageUrl}
                                    alt={p.name}
                                    className="aspect-square w-full rounded-xl bg-stone-100 object-contain"
                                />
                            )}
                            <h2 className="mt-2 line-clamp-1 text-sm font-semibold text-stone-900">
                                {p.name}
                            </h2>
                            <p className="mt-0.5 text-base font-bold text-stone-900">${p.price}</p>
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