"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { graphqlRequest } from "@/lib/graphql";

type Collection = {
    id: string;
    name: string;
    slug: string;
    description: string;
    imageUrl: string;
    products: { id: string }[];
};

export default function CollectionsPage() {
    const [collections, setCollections] = useState<Collection[]>([]);
    const [allCount, setAllCount] = useState<number>(0);
    const [allCover, setAllCover] = useState<string>("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        Promise.all([
            graphqlRequest<{ collections: Collection[] }>(
                `{ collections { id name slug description imageUrl products { id } } }`
            ),
            graphqlRequest<{ products: { id: string; imageUrl: string }[] }>(
                `{ products { id imageUrl } }`
            ),
        ])
            .then(([colData, prodData]) => {
                setCollections(colData.collections || []);
                const prods = prodData.products || [];
                setAllCount(prods.length);
                setAllCover(prods[0]?.imageUrl || "");
            })
            .finally(() => setLoading(false));
    }, []);

    return (
        <main className="w-full px-4 py-10 sm:px-8 lg:px-14">
            <h1 className="mb-6 font-[family-name:var(--font-display)] text-3xl font-bold text-stone-900">
                Collections
            </h1>

            {loading ? (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {[1, 2, 3].map((n) => (
                        <div key={n} className="h-64 animate-pulse rounded-2xl bg-stone-200" />
                    ))}
                </div>
            ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    <Link
                        href="/collections/all"
                        className="group overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                        <div className="aspect-[16/10] w-full bg-stone-100">
                            {allCover && (
                                <img
                                    src={allCover}
                                    alt="All Products"
                                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                />
                            )}
                        </div>
                        <div className="p-4">
                            <h2 className="text-lg font-bold text-stone-900">All Products</h2>
                            <p className="mt-1 line-clamp-2 text-xs text-stone-500">
                                Browse our entire catalog with filters, sizes, and sorting.
                            </p>
                            <p className="mt-2 text-xs font-semibold text-amber-800">
                                {allCount} products →
                            </p>
                        </div>
                    </Link>
                    {collections.map((c) => (
                        <Link
                            key={c.id}
                            href={`/collections/${c.slug}`}
                            className="group overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
                        >
                            <div className="aspect-[16/10] w-full bg-stone-100">
                                {c.imageUrl && (
                                    <img
                                        src={c.imageUrl}
                                        alt={c.name}
                                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                    />
                                )}
                            </div>
                            <div className="p-4">
                                <h2 className="text-lg font-bold text-stone-900">{c.name}</h2>
                                {c.description && (
                                    <p className="mt-1 line-clamp-2 text-xs text-stone-500">{c.description}</p>
                                )}
                                <p className="mt-2 text-xs font-semibold text-amber-800">
                                    {c.products.length} products →
                                </p>
                            </div>
                        </Link>
                    ))}
                </div>
            )}
        </main>
    );
}