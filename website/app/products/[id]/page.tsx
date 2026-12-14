"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { graphqlRequest } from "@/lib/graphql";

type Review = { id: string; authorName: string; rating: number; comment: string };

type Variant = {
    id: string;
    sku: string;
    price: string;
    stock: number;
    attributes: string; //JSONString from graphql
};

type Product = {
    id: string;
    name: string;
    price: string;
    size: string;
    stock: number;
    imageUrl: string;
    category?: { name: string } | null;
    reviews?: Review[];
    variants?: Variant[];
};

function ProductDetail() {
    const { id } = useParams<{ id: string }>();
    const [product, setProduct] = useState<Product | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [comment, setComment] = useState("");
    const [authorName, setAuthorName] = useState("");
    const [rating, setRating] = useState("5");
    const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);

    useEffect(() => {
        async function fetchProduct() {
            try {
                setLoading(true);
                setError("");
                const data = await graphqlRequest<{ product: Product }>(
                    `query ($id: ID!) { 
                        product(id: $id) { 
                            id name price size stock imageUrl category { name }
                            reviews { id authorName rating comment} 
                            variants {id sku price stock attributes}
                           } 
                        }`,
                    { id }
                );
                setProduct(data.product);
                if (data.product?.variants?.length) {
                    setSelectedVariant(data.product.variants[0]);
                }
            } catch (err) {
                setError(err instanceof Error ? err.message : "Failed to load product");
            } finally {
                setLoading(false);
            }
        }
        fetchProduct();
    }, [id]);

    async function submitReview(e: React.FormEvent) {
        e.preventDefault();
        await graphqlRequest(
            `mutation ($productId: ID!, $authorName: String, $rating: Int!, $comment: String) {
        addReview(productId: $productId, authorName: $authorName, rating: $rating, comment: $comment) {
            review { id }
        }
        }`,
            { productId: id, authorName: authorName || "Guest", rating: Number(rating), comment }
        );
        setComment("");
        // Re-fetch product so the new review appears immediately
        const data = await graphqlRequest<{ product: Product }>(
            `query ($id: ID!) {
        product(id: $id) {
            id name price size stock imageUrl category { name }
            reviews { id authorName rating comment }
            variants { id sku price stock attributes }
        }
        }`,
            { id }
        );
        setProduct(data.product);
    }

    if (loading) {
        return (
            <main className="mx-auto max-w-2xl animate-pulse px-6 py-10">
                <div className="h-4 w-28 rounded bg-stone-200" />
                <div className="my-4 aspect-square w-full max-w-md rounded-xl bg-stone-200" />
                <div className="h-7 w-1/2 rounded bg-stone-200" />
                <div className="mt-2 h-4 w-24 rounded bg-stone-200" />
                <div className="mt-2 h-6 w-20 rounded bg-stone-200" />
            </main>
        );
    }
    if (error) return <p style={{ margin: 40, color: "red", fontFamily: "sans-serif" }}>Error: {error}</p>;
    if (!product) return <p style={{ margin: 40, fontFamily: "sans-serif" }}>Product not found.</p>;

    const displayPrice = selectedVariant ? selectedVariant.price : product.price;
    const displayStock = selectedVariant ? selectedVariant.stock : product.stock;

    return (
        <main className="mx-auto max-w-2xl px-6 py-10 font-sans">
            <Link href="/" className="text-sm text-zinc-600 hover:underline">
                ← Back to Store
            </Link>
            {product.imageUrl && (
                <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="my-4 aspect-square w-full max-w-md rounded-xl bg-zinc-100 object-contain"
                />
            )}
            <h1 className="mt-2 text-2xl font-bold">{product.name}</h1>
            {product.category && <p className="text-sm text-blue-600">Category: {product.category.name}</p>}
            <p className="mt-1 text-sm text-zinc-600">Size: {product.size}</p>
            <p className="mt-1 text-xl font-bold">${displayPrice}</p>
            <p className="mt-1 text-sm text-zinc-600">
                Available Stock: {displayStock}
                {selectedVariant && (
                    <span className="ml-2 text-xs text-zinc-400">(SKU: {selectedVariant.sku})</span>
                )}
            </p>

            {product.variants && product.variants.length > 0 && (
                <div className="mt-4">
                    <p className="mb-2 text-xs font-semibold uppercase text-zinc-500">Select Option</p>
                    <div className="flex flex-wrap gap-2">
                        {product.variants.map((v) => {
                            const attrs =
                                typeof v.attributes === "string"
                                    ? JSON.parse(v.attributes)
                                    : v.attributes;
                            const label = Object.values(attrs).join(" / ") || v.sku;
                            const active = selectedVariant?.id === v.id;
                            return (
                                <button
                                    key={v.id}
                                    type="button"
                                    onClick={() => setSelectedVariant(v)}
                                    className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
                                        active
                                            ? "border-stone-900 bg-stone-900 text-white"
                                            : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                                    }`}
                                >
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            <section className="mt-8 border-t border-zinc-200 pt-6">
                <h2 className="mb-4 text-lg font-bold">
                    Reviews ({product.reviews?.length || 0})
                </h2>

                <form onSubmit={submitReview} className="mb-6 flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4">
                    <div className="flex gap-2">
                        <input
                            placeholder="Your name"
                            value={authorName}
                            onChange={(e) => setAuthorName(e.target.value)}
                            className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                        />
                        <select
                            value={rating}
                            onChange={(e) => setRating(e.target.value)}
                            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                        >
                            <option value="5">5 ★</option>
                            <option value="4">4 ★</option>
                            <option value="3">3 ★</option>
                            <option value="2">2 ★</option>
                            <option value="1">1 ★</option>
                        </select>
                    </div>
                    <textarea
                        placeholder="Write a review..."
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        rows={2}
                        className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                    />
                    <button
                        type="submit"
                        className="self-start rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
                    >
                        Submit Review
                    </button>
                </form>

                {!product.reviews || product.reviews.length === 0 ? (
                    <p className="text-sm text-zinc-500">No reviews yet. Be the first to review!</p>
                ) : (
                    <ul className="space-y-3">
                        {product.reviews.map((r) => (
                            <li key={r.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                                <div className="flex items-center justify-between">
                                    <span className="font-semibold text-sm">{r.authorName}</span>
                                    <span className="text-sm font-medium text-amber-500">
                                        {"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}
                                    </span>
                                </div>
                                {r.comment && <p className="mt-1 text-sm text-zinc-600">{r.comment}</p>}
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </main>
    );
}

export default function ProductDetailPage() {
    return (
        <Suspense fallback={<p style={{ margin: 40, fontFamily: "sans-serif" }}>Loading product...</p>}>
            <ProductDetail />
        </Suspense>
    );
}