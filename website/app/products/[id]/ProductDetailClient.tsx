"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { graphqlRequest } from "@/lib/graphql";
import { useCart } from "@/context/CartContext";
import { trackEvent } from "@/lib/analytics";

type Review = { id: string; authorName: string; rating: number; comment: string };

type Variant = {
    id: string;
    sku: string;
    price: string;
    stock: number;
    attributes: string; //JSONString from graphql
};

export type Product = {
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

function ProductDetail({ initialProduct = null }: { initialProduct?: Product | null }) {
    const { id } = useParams<{ id: string }>();
    const [product, setProduct] = useState<Product | null>(initialProduct);
    const [loading, setLoading] = useState(!initialProduct);
    const [error, setError] = useState("");
    const [comment, setComment] = useState("");
    const [authorName, setAuthorName] = useState("");
    const [rating, setRating] = useState("5");
    const [selectedVariant, setSelectedVariant] = useState<Variant | null>(
        initialProduct?.variants?.length ? initialProduct.variants[0] : null
    );
    const [imgIndex, setImgIndex] = useState(0);
    const [qty, setQty] = useState(1);
    const [customerName, setCustomerName] = useState("");
    const [orderMsg, setOrderMsg] = useState("");
    const [buying, setBuying] = useState(false);
    const [addedMsg, setAddedMsg] = useState(false);
    const { addToCart, openCart } = useCart();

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
        if (!initialProduct) {
            fetchProduct();
        }
    }, [id, initialProduct]);

    useEffect(() => {
        if (!product) return;
        trackEvent("view_item", {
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
    }, [product?.id]);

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

    async function buyNow() {
        if (!product) return;
        try {
            setBuying(true);
            setOrderMsg("");
            for (let i = 0; i < qty; i++) {
                await graphqlRequest(
                    `mutation ($productId: ID!, $customerName: String) {
                        createOrder(productId: $productId, customerName: $customerName) {
                            order { id }
                        }
                    }`,
                    { productId: product.id, customerName: customerName.trim() || "Guest" }
                );
            }
            setOrderMsg(`Order placed for ${qty} × ${product.name}!`);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not place order");
        } finally {
            setBuying(false);
        }
    }

    if (loading) {
        return (
            <main className="mx-auto max-w-6xl animate-pulse px-4 py-6 sm:px-6 sm:py-10">
                <div className="h-4 w-28 rounded bg-stone-200" />
                <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-12">
                    <div>
                        <div className="aspect-square w-full rounded-2xl bg-stone-200" />
                        <div className="mt-3 flex gap-3">
                            <div className="h-20 w-20 rounded-xl bg-stone-200" />
                            <div className="h-20 w-20 rounded-xl bg-stone-200" />
                            <div className="h-20 w-20 rounded-xl bg-stone-200" />
                        </div>
                    </div>
                    <div className="space-y-4">
                        <div className="h-8 w-2/3 rounded bg-stone-200" />
                        <div className="h-4 w-32 rounded bg-stone-200" />
                        <div className="h-4 w-44 rounded bg-stone-200" />
                        <div className="h-9 w-24 rounded bg-stone-200" />
                        <div className="flex gap-2 pt-4">
                            <div className="h-10 w-24 rounded-xl bg-stone-200" />
                            <div className="h-10 w-24 rounded-xl bg-stone-200" />
                        </div>
                        <div className="flex gap-3 pt-4">
                            <div className="h-12 flex-1 rounded-xl bg-stone-200" />
                            <div className="h-12 flex-1 rounded-xl bg-stone-200" />
                        </div>
                    </div>
                </div>
            </main>
        );
    }
    if (error) return <p style={{ margin: 40, color: "red", fontFamily: "sans-serif" }}>Error: {error}</p>;
    if (!product) return <p style={{ margin: 40, fontFamily: "sans-serif" }}>Product not found.</p>;

    const displayPrice = selectedVariant ? selectedVariant.price : product.price;
    const displayStock = selectedVariant ? selectedVariant.stock : product.stock;

    // Collect main image + any extra images stored inside variant.attributes.images (array)
    const variantAttrs = selectedVariant
        ? typeof selectedVariant.attributes === "string"
            ? JSON.parse(selectedVariant.attributes)
            : selectedVariant.attributes
        : {};
    const galleryImages: string[] = [
        ...(product.imageUrl ? [product.imageUrl] : []),
        ...(Array.isArray(variantAttrs?.images) ? variantAttrs.images : []),
    ];
    const activeImage = galleryImages[imgIndex] || galleryImages[0] || "";

    const variantLabel = selectedVariant
        ? Object.entries(variantAttrs)
              .filter(([k]) => k !== "images")
              .map(([, val]) => val)
              .join(" / ") || selectedVariant.sku
        : undefined;

    function handleAddToCart() {
        if (!product) return;
        addToCart(
            {
                key: selectedVariant ? `${product.id}-${selectedVariant.id}` : product.id,
                productId: product.id,
                name: product.name,
                price: displayPrice,
                stock: displayStock,
                imageUrl: product.imageUrl,
                variantLabel,
            },
            qty
        );
        setAddedMsg(true);
        openCart();
        trackEvent("add_to_cart", {
            currency: "USD",
            value: Number(displayPrice) * qty,
            items: [
                {
                    item_id: product.id,
                    item_name: product.name,
                    item_category: product.category?.name,
                    item_variant: variantLabel,
                    price: Number(displayPrice),
                    quantity: qty,
                },
            ],
        });
        setTimeout(() => setAddedMsg(false), 1200);
    }

    const reviewCount = product.reviews?.length || 0;
    const avgRating = reviewCount
        ? (product.reviews!.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1)
        : "5.0";

    return (
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
            <Link href="/" className="inline-block text-sm font-medium text-stone-600 hover:text-stone-900 hover:underline">
                ← Back to Store
            </Link>

            <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-12">
                {/* LEFT: 1:1 Image Gallery + Thumbnails */}
                <div>
                    <div className="relative overflow-hidden rounded-2xl border border-stone-200 bg-white">
                        {activeImage ? (
                            <img
                                src={activeImage}
                                alt={product.name}
                                className="aspect-square w-full object-contain"
                            />
                        ) : (
                            <div className="flex aspect-square w-full items-center justify-center bg-stone-100 text-sm text-stone-400">
                                No Image
                            </div>
                        )}
                        {galleryImages.length > 1 && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setImgIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length)}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/85 px-3 py-1.5 text-lg shadow hover:bg-white"
                                >
                                    ‹
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setImgIndex((prev) => (prev + 1) % galleryImages.length)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/85 px-3 py-1.5 text-lg shadow hover:bg-white"
                                >
                                    ›
                                </button>
                            </>
                        )}
                    </div>

                    {galleryImages.length > 1 && (
                        <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
                            {galleryImages.map((img, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setImgIndex(idx)}
                                    className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 bg-white transition ${
                                        idx === imgIndex ? "border-stone-900" : "border-stone-200 opacity-70 hover:opacity-100"
                                    }`}
                                >
                                    <img src={img} alt="" className="h-full w-full object-contain" />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* RIGHT: Product Info & Actions */}
                <div className="flex flex-col">
                    <div className="flex items-start justify-between gap-4">
                        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-stone-900 sm:text-3xl">
                            {product.name}
                        </h1>
                        {product.category && (
                            <span className="shrink-0 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                                {product.category.name}
                            </span>
                        )}
                    </div>

                    <div className="mt-2 flex items-center gap-2 text-sm text-stone-600">
                        <span className="text-amber-500">★</span>
                        <span className="font-semibold text-stone-900">{avgRating}</span>
                        <span>|</span>
                        <a href="#reviews" className="hover:underline">
                            {reviewCount} {reviewCount === 1 ? "Review" : "Reviews"}
                        </a>
                    </div>

                    <div className="mt-4 space-y-1 text-sm text-stone-600">
                        <p>Default Size: <strong className="text-stone-900">{product.size}</strong></p>
                        <p>
                            Availability:{" "}
                            <strong className={displayStock > 0 ? "text-emerald-700" : "text-red-600"}>
                                {displayStock > 0 ? `${displayStock} in stock` : "Out of stock"}
                            </strong>
                            {selectedVariant && (
                                <span className="ml-2 text-xs text-stone-400">(SKU: {selectedVariant.sku})</span>
                            )}
                        </p>
                    </div>

                    <p className="mt-4 text-3xl font-bold text-stone-900">${displayPrice}</p>

                    {product.variants && product.variants.length > 0 && (
                        <div className="mt-5 border-t border-stone-200 pt-4">
                            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
                                Select Option
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {product.variants.map((v) => {
                                    const attrs =
                                        typeof v.attributes === "string"
                                            ? JSON.parse(v.attributes)
                                            : v.attributes;
                                    const label = Object.entries(attrs)
                                        .filter(([k]) => k !== "images")
                                        .map(([, val]) => val)
                                        .join(" / ") || v.sku;
                                    const active = selectedVariant?.id === v.id;
                                    return (
                                        <button
                                            key={v.id}
                                            type="button"
                                            onClick={() => {
                                                setSelectedVariant(v);
                                                setImgIndex(0);
                                            }}
                                            className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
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

                    <div className="mt-5 border-t border-stone-200 pt-5 space-y-4">
                        <div className="flex flex-wrap items-center gap-4">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-stone-700">Qty:</span>
                                <div className="flex items-center rounded-lg border border-stone-300 bg-white">
                                    <button
                                        type="button"
                                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                                        className="px-3 py-1 text-sm font-semibold hover:bg-stone-100"
                                    >
                                        -
                                    </button>
                                    <span className="w-8 text-center text-sm font-semibold">{qty}</span>
                                    <button
                                        type="button"
                                        onClick={() => setQty((q) => Math.min(Math.max(1, displayStock), q + 1))}
                                        className="px-3 py-1 text-sm font-semibold hover:bg-stone-100"
                                    >
                                        +
                                    </button>
                                </div>
                            </div>

                            <input
                                placeholder="Your name for order"
                                value={customerName}
                                onChange={(e) => setCustomerName(e.target.value)}
                                className="flex-1 min-w-[160px] rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-stone-900"
                            />
                        </div>

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={handleAddToCart}
                                disabled={displayStock <= 0}
                                className={`flex-1 rounded-xl py-3 text-sm font-semibold tracking-wide text-white uppercase transition disabled:cursor-not-allowed disabled:bg-stone-300 ${
                                    addedMsg ? "bg-emerald-600" : "bg-stone-900 hover:bg-amber-800"
                                }`}
                            >
                                {displayStock <= 0 ? "Out of Stock" : addedMsg ? "Added ✓" : "Add to Cart"}
                            </button>
                            <button
                                type="button"
                                onClick={buyNow}
                                disabled={buying || displayStock <= 0}
                                className="flex-1 rounded-xl border border-stone-900 bg-white py-3 text-sm font-semibold tracking-wide text-stone-900 uppercase transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                {buying ? "Placing Order..." : "Buy It Now"}
                            </button>
                        </div>

                        {orderMsg && (
                            <p className="rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
                                {orderMsg}
                            </p>
                        )}
                    </div>
                </div>
            </div>

            <section id="reviews" className="mt-12 border-t border-stone-200 pt-8">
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

export default function ProductDetailClient({
    initialProduct = null,
}: {
    initialProduct?: Product | null;
}) {
    return (
        <Suspense fallback={<p style={{ margin: 40, fontFamily: "sans-serif" }}>Loading product...</p>}>
            <ProductDetail initialProduct={initialProduct} />
        </Suspense>
    );
}