"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import {
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Copy,
    Heart,
    Link2,
    RotateCcw,
    Share2,
    ShieldCheck,
    Truck,
    X,
    ZoomIn,
} from "lucide-react";
import { graphqlRequest } from "@/lib/graphql";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { Loader } from "@/components/Loader";
import { optimizeImage } from "@/lib/image";
import { CollectionSection } from "@/components/CollectionSection";
import { ProductCard, type ProductCardData } from "@/components/ProductCard";
import { RecentlyViewedSection, recordRecentlyViewed } from "@/components/RecentlyViewedSection";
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
    description?: string;
    price: string;
    compareAtPrice?: string | null;
    size: string;
    stock: number;
    imageUrl: string;
    galleryImages?: string[] | string;
    category?: { name: string } | null;
    reviews?: Review[];
    variants?: Variant[];
};

function ProductDetail({ initialProduct = null }: { initialProduct?: Product | null }) {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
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
    const [isZoomed, setIsZoomed] = useState(false);
    const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
    const [lightboxOpen, setLightboxOpen] = useState(false);
    const [qty, setQty] = useState(1);
    const [orderMsg, setOrderMsg] = useState("");
    const [buying, setBuying] = useState(false);
    const [addedMsg, setAddedMsg] = useState(false);
    const [copiedLink, setCopiedLink] = useState(false);
    const [shareOpen, setShareOpen] = useState(false);
    const shareRef = useRef<HTMLDivElement | null>(null);
    const [copiedCode, setCopiedCode] = useState(false);
    const [pincode, setPincode] = useState("");
    const [deliveryMsg, setDeliveryMsg] = useState("");
    const [openInfo, setOpenInfo] = useState<"fabric" | "shipping" | "fit" | null>("fabric");
    const [relatedProducts, setRelatedProducts] = useState<ProductCardData[]>([]);
    const [relatedLoading, setRelatedLoading] = useState(false);
    const { addToCart, openCart } = useCart();
    const { isWishlisted, isToggling, toggleWishlist } = useWishlist();

    useEffect(() => {
        async function fetchProduct() {
            try {
                setLoading(true);
                setError("");
                const data = await graphqlRequest<{ product: Product }>(
                    `query ($id: ID!) { 
                        product(id: $id) { 
                            id name description price compareAtPrice size stock imageUrl galleryImages category { name }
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
        if (!product?.id) return;
        recordRecentlyViewed(product);
        let cancelled = false;

        async function fetchRelated() {
            try {
                setRelatedLoading(true);
                const categoryName = product?.category?.name || null;
                const query = `query ($slug: String!, $category: String, $perPage: Int) {
                    paginatedCollectionProducts(slug: $slug, category: $category, perPage: $perPage) {
                        items { id name price compareAtPrice size stock imageUrl category { name } }
                    }
                }`;

                const res = await graphqlRequest<{
                    paginatedCollectionProducts: { items: ProductCardData[] };
                }>(query, { slug: "all", category: categoryName, perPage: 8 });

                const items = (res.paginatedCollectionProducts?.items || []).filter(
                    (p) => p.id !== product?.id
                );

                if (items.length < 2 && categoryName) {
                    const fallback = await graphqlRequest<{
                        paginatedCollectionProducts: { items: ProductCardData[] };
                    }>(query, { slug: "all", category: null, perPage: 8 });
                    const seen = new Set(items.map((p) => p.id));
                    for (const item of fallback.paginatedCollectionProducts?.items || []) {
                        if (item.id !== product?.id && !seen.has(item.id)) {
                            items.push(item);
                            seen.add(item.id);
                        }
                    }
                }

                if (!cancelled) {
                    setRelatedProducts(items.slice(0, 4));
                }
            } catch {
                // Non-critical recommendation strip
            } finally {
                if (!cancelled) setRelatedLoading(false);
            }
        }

        fetchRelated();
        return () => {
            cancelled = true;
        };
    }, [product?.id, product?.category?.name]);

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

    function buyNow() {
        if (!product || displayStock <= 0) return;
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
        trackEvent("begin_checkout", {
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
        const token = localStorage.getItem("customer_token");
        router.push(token ? "/checkout" : "/login?next=/checkout");
    }

    if (loading) {
        return (
            <main className="w-full animate-pulse px-4 py-6 sm:px-8 sm:py-10 lg:px-14">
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
    let productGallery: string[] = [];
    if (Array.isArray(product.galleryImages)) {
        productGallery = product.galleryImages;
    } else if (typeof product.galleryImages === "string") {
        try {
            const parsed = JSON.parse(product.galleryImages);
            if (Array.isArray(parsed)) productGallery = parsed;
        } catch {
            productGallery = [];
        }
    }

    const galleryImages: string[] = Array.from(
        new Set(
            [
                ...(product.imageUrl ? [product.imageUrl] : []),
                ...productGallery,
                ...(Array.isArray(variantAttrs?.images) ? variantAttrs.images : []),
            ].filter(Boolean)
        )
    );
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

    useEffect(() => {
        if (!lightboxOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setLightboxOpen(false);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [lightboxOpen]);

    function handleImageMouseMove(e: React.MouseEvent<HTMLDivElement>) {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        setZoomPos({ x, y });
        setIsZoomed(true);
    }

    useEffect(() => {
        if (!shareOpen) return;
        function handleOutside(e: MouseEvent | TouchEvent) {
            if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
                setShareOpen(false);
            }
        }
        function handleEsc(e: KeyboardEvent) {
            if (e.key === "Escape") setShareOpen(false);
        }
        document.addEventListener("mousedown", handleOutside);
        document.addEventListener("touchstart", handleOutside);
        document.addEventListener("keydown", handleEsc);
        return () => {
            document.removeEventListener("mousedown", handleOutside);
            document.removeEventListener("touchstart", handleOutside);
            document.removeEventListener("keydown", handleEsc);
        };
    }, [shareOpen]);

    function handleCopyLink() {
        navigator.clipboard.writeText(window.location.href);
        setCopiedLink(true);
        setTimeout(() => {
            setCopiedLink(false);
            setShareOpen(false);
        }, 1200);
    }

    async function handleNativeShare() {
        if (!product || typeof navigator === "undefined" || !navigator.share) return;
        try {
            await navigator.share({
                title: product.name,
                text: `Check out ${product.name} ($${displayPrice}) on HAUTECLOTH`,
                url: window.location.href,
            });
            setShareOpen(false);
        } catch {
            // User cancelled share sheet
        }
    }

    function handlePincodeCheck(e: React.FormEvent) {
        e.preventDefault();
        if (pincode.trim().length < 4) {
            setDeliveryMsg("Enter a valid postal / PIN code.");
            return;
        }
        setDeliveryMsg("Estimated delivery in 2–4 business days · Free Express Shipping");
    }

    return (
        <main className="w-full px-4 py-6 pb-24 sm:px-8 sm:py-10 md:pb-12 lg:px-14">
            {/* Breadcrumb Navigation */}
            <nav className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                <Link href="/" className="hover:text-stone-900 hover:underline">
                    Home
                </Link>
                <span>/</span>
                {product.category?.name ? (
                    <>
                        <Link
                            href={`/collections/all?category=${encodeURIComponent(product.category.name)}`}
                            className="hover:text-stone-900 hover:underline"
                        >
                            {product.category.name}
                        </Link>
                        <span>/</span>
                    </>
                ) : (
                    <>
                        <Link href="/collections/all" className="hover:text-stone-900 hover:underline">
                            Shop All
                        </Link>
                        <span>/</span>
                    </>
                )}
                <span className="truncate font-medium text-stone-800">{product.name}</span>
            </nav>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-12">
                {/* LEFT: 1:1 Image Gallery + Thumbnails */}
                <div className="md:sticky md:top-24 md:self-start">
                    <div
                        onMouseMove={handleImageMouseMove}
                        onMouseLeave={() => setIsZoomed(false)}
                        onClick={() => activeImage && setLightboxOpen(true)}
                        className="relative cursor-zoom-in overflow-hidden rounded-2xl border border-stone-200 bg-white"
                    >
                        {activeImage && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setLightboxOpen(true);
                                }}
                                aria-label="Zoom image"
                                className="absolute left-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-stone-700 shadow-sm backdrop-blur-xs transition hover:scale-105 hover:bg-white"
                            >
                                <ZoomIn className="h-4 w-4" />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                toggleWishlist(product);
                            }}
                            disabled={isToggling(product.id)}
                            aria-label={isWishlisted(product.id) ? "Remove from wishlist" : "Add to wishlist"}
                            className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-stone-700 shadow-sm backdrop-blur-xs transition hover:scale-105 hover:bg-white disabled:cursor-wait"
                        >
                            {isToggling(product.id) ? (
                                <Loader size="sm" />
                            ) : (
                                <Heart
                                    className={`h-4 w-4 transition ${
                                        isWishlisted(product.id) ? "fill-rose-500 text-rose-500" : "text-stone-600"
                                    }`}
                                />
                            )}
                        </button>
                        {activeImage ? (
                            <img
                                src={optimizeImage(activeImage, 1000)}
                                alt={product.name}
                                style={{
                                    transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`,
                                }}
                                className={`aspect-square w-full object-contain transition-transform duration-150 ${
                                    isZoomed ? "md:scale-200" : "scale-100"
                                }`}
                            />
                        ) : (
                            <div className="flex aspect-square w-full items-center justify-center bg-stone-100 text-sm text-stone-400">
                                No Image
                            </div>
                        )}
                        {galleryImages.length > 1 && (
                            <span className="absolute bottom-3 right-3 rounded-full bg-stone-900/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                                {imgIndex + 1} / {galleryImages.length}
                            </span>
                        )}
                        {galleryImages.length > 1 && (
                            <>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setImgIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
                                    }}
                                    className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/85 px-3 py-1.5 text-lg shadow hover:bg-white"
                                >
                                    ‹
                                </button>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setImgIndex((prev) => (prev + 1) % galleryImages.length);
                                    }}
                                    className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/85 px-3 py-1.5 text-lg shadow hover:bg-white"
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
                                    <img src={optimizeImage(img, 200)} alt="" className="h-full w-full object-contain" />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* RIGHT: Product Info & Actions */}
                <div className="flex flex-col">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            {product.category && (
                                <span className="mb-2 inline-block rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold tracking-wide text-amber-800 uppercase">
                                    {product.category.name}
                                </span>
                            )}
                            <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-stone-900 sm:text-3xl">
                                {product.name}
                            </h1>
                        </div>
                        <div ref={shareRef} className="relative shrink-0">
                            <button
                                type="button"
                                onClick={() => setShareOpen((v) => !v)}
                                aria-label="Share product"
                                className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:border-stone-900"
                            >
                                <Share2 className="h-3.5 w-3.5" />
                                <span>Share</span>
                            </button>

                            {shareOpen && (
                                <div className="absolute right-0 z-30 mt-2 w-52 overflow-hidden rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xl">
                                    <p className="px-3 py-1.5 text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                                        Share Product
                                    </p>
                                    <a
                                        href={`https://wa.me/?text=${encodeURIComponent(`Check out ${product.name} ($${displayPrice}) on HAUTECLOTH: ${typeof window !== "undefined" ? window.location.origin + window.location.pathname : ""}`)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => setShareOpen(false)}
                                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-stone-800 hover:bg-emerald-50 hover:text-emerald-700"
                                    >
                                        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-[#25D366]" aria-hidden="true">
                                            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.12c-.24.68-1.42 1.31-1.97 1.39-.51.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.29-5.06-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.6-.37.8-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.18-.31.4-.45.53-.15.15-.3.31-.13.61.17.3.76 1.26 1.64 2.04 1.13 1.01 2.08 1.32 2.38 1.47.3.15.48.12.66-.08.18-.2.76-.89.96-1.19.2-.3.41-.25.68-.15.27.1 1.75.83 2.05.98.3.15.5.22.57.35.08.13.08.73-.16 1.41z" />
                                        </svg>
                                        <span>WhatsApp</span>
                                    </a>
                                    <a
                                        href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(`Check out ${product.name} on HAUTECLOTH`)}&url=${encodeURIComponent(typeof window !== "undefined" ? window.location.origin + window.location.pathname : "")}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => setShareOpen(false)}
                                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100"
                                    >
                                        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-stone-900" aria-hidden="true">
                                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                                        </svg>
                                        <span>Share on X</span>
                                    </a>
                                    <a
                                        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(typeof window !== "undefined" ? window.location.origin + window.location.pathname : "")}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => setShareOpen(false)}
                                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-stone-800 hover:bg-blue-50 hover:text-blue-700"
                                    >
                                        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-[#1877F2]" aria-hidden="true">
                                            <path d="M22.675 0H1.325C.593 0 0 .593 0 1.325v21.351C0 23.407.593 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.593 1.323-1.325V1.325C24 .593 23.407 0 22.675 0z" />
                                        </svg>
                                        <span>Facebook</span>
                                    </a>
                                    <button
                                        type="button"
                                        onClick={handleCopyLink}
                                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-stone-800 hover:bg-stone-100"
                                    >
                                        {copiedLink ? (
                                            <Check className="h-4 w-4 text-emerald-600" />
                                        ) : (
                                            <Link2 className="h-4 w-4 text-stone-500" />
                                        )}
                                        <span>{copiedLink ? "Link copied!" : "Copy Link"}</span>
                                    </button>
                                    {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
                                        <button
                                            type="button"
                                            onClick={handleNativeShare}
                                            className="flex w-full items-center gap-2.5 rounded-xl border-t border-stone-100 px-3 py-2 text-left text-xs font-medium text-stone-800 hover:bg-stone-100"
                                        >
                                            <Share2 className="h-4 w-4 text-stone-500" />
                                            <span>More Apps...</span>
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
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

                    {(() => {
                        const priceNum = Number(displayPrice);
                        const compareNum = product.compareAtPrice ? Number(product.compareAtPrice) : 0;
                        const discountPct =
                            compareNum > priceNum
                                ? Math.round(((compareNum - priceNum) / compareNum) * 100)
                                : 0;
                        return (
                            <div className="mt-4 flex flex-wrap items-baseline gap-3">
                                <p className="text-3xl font-bold text-stone-900">${displayPrice}</p>
                                {discountPct > 0 && (
                                    <>
                                        <span className="text-lg text-stone-400 line-through">
                                            ${product.compareAtPrice}
                                        </span>
                                        <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                                            Save {discountPct}%
                                        </span>
                                    </>
                                )}
                            </div>
                        );
                    })()}

                    {product.description && (
                        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-stone-600">
                            {product.description}
                        </p>
                    )}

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
                                <div className="flex items-center overflow-hidden rounded-lg border border-stone-300 bg-white">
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

                        {/* Delivery Pincode Checker */}
                        <form
                            onSubmit={handlePincodeCheck}
                            className="rounded-2xl border border-stone-200 bg-white p-4"
                        >
                            <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-stone-800">
                                <Truck className="h-4 w-4 text-amber-700" />
                                Check Delivery &amp; Express Shipping
                            </p>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    placeholder="Enter PIN / ZIP code"
                                    value={pincode}
                                    onChange={(e) => setPincode(e.target.value)}
                                    className="flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs outline-none focus:border-stone-900 focus:bg-white"
                                />
                                <button
                                    type="submit"
                                    className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800"
                                >
                                    Check
                                </button>
                            </div>
                            {deliveryMsg && (
                                <p className="mt-2 text-xs font-medium text-emerald-700">{deliveryMsg}</p>
                            )}
                        </form>

                        {/* Exclusive Offers */}
                        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4">
                            <p className="text-xs font-bold tracking-wider text-amber-900 uppercase">
                                Exclusive Store Offers
                            </p>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3.5 py-2.5 text-xs">
                                <div>
                                    <p className="font-semibold text-stone-900">Extra 15% Off First Order</p>
                                    <p className="text-[11px] text-stone-500">Use code HAUTE15 at checkout</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        navigator.clipboard.writeText("HAUTE15");
                                        setCopiedCode(true);
                                        setTimeout(() => setCopiedCode(false), 2000);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1 text-[11px] font-semibold text-amber-300"
                                >
                                    {copiedCode ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                                    {copiedCode ? "Copied" : "HAUTE15"}
                                </button>
                            </div>
                        </div>

                        {/* Trust Badges */}
                        <div className="grid grid-cols-3 gap-2 pt-1 text-center text-[11px] text-stone-600">
                            <div className="rounded-xl border border-stone-200 bg-white p-2.5">
                                <Truck className="mx-auto mb-1 h-4 w-4 text-amber-700" />
                                Free Shipping
                            </div>
                            <div className="rounded-xl border border-stone-200 bg-white p-2.5">
                                <RotateCcw className="mx-auto mb-1 h-4 w-4 text-amber-700" />
                                7-Day Returns
                            </div>
                            <div className="rounded-xl border border-stone-200 bg-white p-2.5">
                                <ShieldCheck className="mx-auto mb-1 h-4 w-4 text-amber-700" />
                                Quality Checked
                            </div>
                        </div>

                        {/* Accordion Details */}
                        <div className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
                            {[
                                {
                                    key: "fabric" as const,
                                    title: "Fabric & Care",
                                    body: "Crafted from breathable, quality-checked textiles. Machine wash cold with similar colors, tumble dry low, and iron on low heat.",
                                },
                                {
                                    key: "fit" as const,
                                    title: "Size & Fit Guide",
                                    body: `True-to-size modern tailored fit. Default displayed size: ${product.size}. Select your preferred option above.`,
                                },
                                {
                                    key: "shipping" as const,
                                    title: "Shipping & 7-Day Returns",
                                    body: "Express dispatch within 24 hours. Easy 7-day returns and size exchanges on unworn items with tags intact.",
                                },
                            ].map((item) => {
                                const open = openInfo === item.key;
                                return (
                                    <div key={item.key}>
                                        <button
                                            type="button"
                                            onClick={() => setOpenInfo(open ? null : item.key)}
                                            className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-stone-900 sm:text-sm"
                                        >
                                            <span>{item.title}</span>
                                            <ChevronDown
                                                className={`h-4 w-4 text-stone-500 transition-transform ${
                                                    open ? "rotate-180" : ""
                                                }`}
                                            />
                                        </button>
                                        {open && (
                                            <p className="px-4 pb-3 text-xs leading-relaxed text-stone-600">
                                                {item.body}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* You May Also Like */}
            <div className="mt-14 border-t border-stone-200 pt-4">
                <CollectionSection slug="best-sellers" />
            </div>

            <section id="reviews" className="mt-10 border-t border-stone-200 pt-8">
                <h2 className="mb-4 font-[family-name:var(--font-display)] text-2xl font-bold text-stone-900">
                    Customer Reviews ({product.reviews?.length || 0})
                </h2>

                <form onSubmit={submitReview} className="mb-6 flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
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

            {/* You May Also Like (Same Category / Catalog) */}
            {(relatedLoading || relatedProducts.length > 0) && (
                <section className="mt-12 border-t border-stone-200 pt-10">
                    <div className="mb-5 flex items-end justify-between gap-2">
                        <div>
                            <p className="text-[11px] font-semibold tracking-[0.2em] text-amber-800 uppercase">
                                Curated For You
                            </p>
                            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-stone-900">
                                You May Also Like
                            </h2>
                        </div>
                        <Link
                            href={
                                product.category?.name
                                    ? `/collections/all?category=${encodeURIComponent(product.category.name)}`
                                    : "/collections/all"
                            }
                            className="text-sm font-semibold text-stone-800 transition hover:text-amber-800 hover:underline"
                        >
                            View More →
                        </Link>
                    </div>
                    {relatedLoading ? (
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                            {Array.from({ length: 4 }).map((_, idx) => (
                                <div
                                    key={idx}
                                    className="animate-pulse rounded-2xl border border-stone-200/80 bg-white p-3 sm:p-4"
                                >
                                    <div className="mb-3 aspect-square w-full rounded-xl bg-stone-200/80" />
                                    <div className="h-4 w-3/4 rounded bg-stone-200/80" />
                                    <div className="mt-2 h-4 w-16 rounded bg-stone-200/80" />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                            {relatedProducts.map((item) => (
                                <ProductCard key={item.id} product={item} />
                            ))}
                        </div>
                    )}
                </section>
            )}

            {/* Recently Viewed Strip */}
            <RecentlyViewedSection excludeId={product.id} />

            {/* Sticky Mobile Bottom Bar */}
            <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-stone-200 bg-white/95 px-4 py-3 backdrop-blur-md md:hidden">
                <div className="mr-1">
                    <p className="text-[10px] font-medium text-stone-500">Price</p>
                    <p className="text-base font-bold text-stone-900">${displayPrice}</p>
                </div>
                <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={displayStock <= 0}
                    className={`flex-1 rounded-xl py-2.5 text-xs font-semibold text-white uppercase ${
                        addedMsg ? "bg-emerald-600" : "bg-stone-900 disabled:bg-stone-300"
                    }`}
                >
                    {displayStock <= 0 ? "Sold Out" : addedMsg ? "Added ✓" : "Add to Cart"}
                </button>
                <button
                    type="button"
                    onClick={buyNow}
                    disabled={buying || displayStock <= 0}
                    className="flex-1 rounded-xl bg-amber-700 py-2.5 text-xs font-semibold text-white uppercase disabled:bg-amber-300"
                >
                    Buy Now
                </button>
            </div>

            {/* Fullscreen Image Lightbox Modal */}
            {lightboxOpen && activeImage && (
                <div
                    onClick={() => setLightboxOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
                >
                    <button
                        type="button"
                        onClick={() => setLightboxOpen(false)}
                        aria-label="Close zoom"
                        className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25"
                    >
                        <X className="h-5 w-5" />
                    </button>

                    {galleryImages.length > 1 && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setImgIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
                            }}
                            aria-label="Previous image"
                            className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-2.5 text-white transition hover:bg-white/25"
                        >
                            <ChevronLeft className="h-6 w-6" />
                        </button>
                    )}

                    <img
                        src={optimizeImage(activeImage, 1400)}
                        alt={product.name}
                        onClick={(e) => e.stopPropagation()}
                        className="max-h-[85vh] max-w-[90vw] rounded-2xl bg-white object-contain shadow-2xl"
                    />

                    {galleryImages.length > 1 && (
                        <>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setImgIndex((prev) => (prev + 1) % galleryImages.length);
                                }}
                                aria-label="Next image"
                                className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-2.5 text-white transition hover:bg-white/25"
                            >
                                <ChevronRight className="h-6 w-6" />
                            </button>
                            <span className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white">
                                {imgIndex + 1} / {galleryImages.length}
                            </span>
                        </>
                    )}
                </div>
            )}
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