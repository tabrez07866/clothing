"use client";
import { graphqlRequest } from "@/lib/graphql";
import { optimizeImage } from "@/lib/image";
import { useCart } from "@/context/CartContext";
import { trackEvent } from "@/lib/analytics";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";
import { CollectionSection } from "@/components/CollectionSection";

type CollectionCard = {
  id: string;
  name: string;
  slug: string;
  imageUrl: string;
  products: { id: string }[];
};

type Product = {
  id: string;
  name: string;
  price: string;
  size: string;
  stock: number;
  imageUrl: string;
  category?: { name: string } | null;
};

const SIZES = ["", "S", "M", "L", "XL"];

export default function ShopPage() {
  const { addToCart: addItemToCart, openCart } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [collections, setCollections] = useState<CollectionCard[]>([]);
  const [aboveFoldLoading, setAboveFoldLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [desktopSlides, setDesktopSlides] = useState<string[]>([]);
  const [mobileSlides, setMobileSlides] = useState<string[]>([]);
  const [slideLinks, setSlideLinks] = useState<string[]>([]);
  const [slideIndex, setSlideIndex] = useState(0);
  const router = useRouter();
  const [addedId, setAddedId] = useState<string | null>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [wishlistToast, setWishlistToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showWishlistToast(message: string) {
    setWishlistToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setWishlistToast(null);
    }, 2200);
  }

  async function loadProducts() {
    try {
      setLoading(true);
      setError("");
      const data = await graphqlRequest<{ products: Product[] }>(
        `{ products { id name price size stock imageUrl category { name } } }`
      );
      setProducts(data.products);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load products");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadByPriority() {
      // Priority 1: Above-the-fold (Hero Banner + Shop by Collection) in ONE request
      try {
        const topData = await graphqlRequest<{
          collections: CollectionCard[];
          shopMeta: { key: string; value: string }[];
        }>(
          `{
            collections { id name slug imageUrl products { id } }
            shopMeta(keys: ["banner_slider"]) { key value }
          }`
        );
        if (cancelled) return;
        setCollections(topData.collections || []);

        const entry = topData.shopMeta?.[0];
        if (entry?.value) {
          const parsed: Record<string, string> =
            typeof entry.value === "string" ? JSON.parse(entry.value) : entry.value;
          const keys = Object.keys(parsed).sort();
          setDesktopSlides(
            keys
              .filter((k) => k.startsWith("desktop") || k.startsWith("deskop"))
              .map((k) => parsed[k])
              .filter(Boolean)
          );
          setMobileSlides(
            keys
              .filter((k) => k.startsWith("mobile"))
              .map((k) => parsed[k])
              .filter(Boolean)
          );
          setSlideLinks(
            keys
              .filter((k) => k.startsWith("link"))
              .map((k) => parsed[k])
              .filter(Boolean)
          );
        }
      } catch {
        // Ignore banner/collection transient failures
      } finally {
        if (!cancelled) setAboveFoldLoading(false);
      }

      // Priority 2: Below-the-fold (Featured Products + Wishlist)
      if (!cancelled) {
        loadProducts();
        if (localStorage.getItem("customer_token")) {
          graphqlRequest<{ myWishlist: { product: { id: string } }[] }>(
            `{ myWishlist { product { id } } }`
          )
            .then((data) => {
              if (!cancelled) {
                setWishlistIds((data.myWishlist || []).map((w) => w.product.id));
              }
            })
            .catch(() => {});
        }
      }
    }

    loadByPriority();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleToggleWishlist(productId: string) {
    if (!localStorage.getItem("customer_token")) {
      router.push("/login");
      return;
    }

    const wasSaved = wishlistIds.includes(productId);
    const nextIds = wasSaved
      ? wishlistIds.filter((id) => id !== productId)
      : [...wishlistIds, productId];
    setWishlistIds(nextIds);
    window.dispatchEvent(
      new CustomEvent("wishlist_change", { detail: { count: nextIds.length } })
    );
    showWishlistToast(wasSaved ? "Removed from wishlist" : "Added to wishlist");

    if (!wasSaved) {
      const prod = products.find((p) => p.id === productId);
      trackEvent("add_to_wishlist", {
        currency: "USD",
        value: Number(prod?.price || 0),
        items: [
          {
            item_id: productId,
            item_name: prod?.name,
            item_category: prod?.category?.name,
            price: Number(prod?.price || 0),
            quantity: 1,
          },
        ],
      });
    }

    try {
      const res = await graphqlRequest<{ toggleWishlist: { saved: boolean } }>(
        `mutation ($productId: ID!) {
          toggleWishlist(productId: $productId) {
            saved
          }
        }`,
        { productId }
      );
      const saved = res.toggleWishlist.saved;
      const synced = saved
        ? nextIds.includes(productId)
          ? nextIds
          : [...nextIds, productId]
        : nextIds.filter((id) => id !== productId);
      setWishlistIds(synced);
      window.dispatchEvent(
        new CustomEvent("wishlist_change", { detail: { count: synced.length } })
      );
    } catch {
      // Revert on error
      setWishlistIds(wishlistIds);
      window.dispatchEvent(
        new CustomEvent("wishlist_change", { detail: { count: wishlistIds.length } })
      );
    }
  }

  const totalSlides = Math.max(desktopSlides.length, mobileSlides.length);

  useEffect(() => {
    if (totalSlides <= 1) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % totalSlides);
    }, 4000);
    return () => clearInterval(timer);
  }, [totalSlides]);

  useEffect(() => {
    const reload = () => loadProducts();
    window.addEventListener("products_refresh", reload);
    return () => window.removeEventListener("products_refresh", reload);
  }, []);

  function addToCart(product: Product) {
    setStatus("");
    setAddedId(product.id);
    setTimeout(() => setAddedId((curr) => (curr === product.id ? null : curr)), 900);
    addItemToCart({
      key: product.id,
      productId: product.id,
      name: product.name,
      price: product.price,
      stock: product.stock,
      imageUrl: product.imageUrl,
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
    <div className="bg-[#FAF8F5] text-stone-900">
      <main className="w-full px-4 py-5 sm:px-8 sm:py-8 lg:px-14">
        {aboveFoldLoading && totalSlides === 0 && (
          <div className="mb-6 aspect-[3/4] w-full animate-pulse rounded-2xl bg-stone-200/80 sm:mb-8 sm:aspect-video" />
        )}
        {totalSlides > 0 && (
          <section className="relative mb-6 aspect-[3/4] overflow-hidden rounded-2xl bg-stone-900 shadow-md sm:mb-8 sm:aspect-video">
            <Link
              href={slideLinks[slideIndex] || "/collections/all"}
              className="block h-full w-full"
            >
              {desktopSlides.length > 0 && (
                <img
                  src={optimizeImage(desktopSlides[slideIndex % desktopSlides.length], 1400)}
                  alt={`Banner ${slideIndex + 1}`}
                  fetchPriority={slideIndex === 0 ? "high" : "auto"}
                  decoding="async"
                  className="hidden h-full w-full object-cover object-top sm:block"
                />
              )}
              {mobileSlides.length > 0 && (
                <img
                  src={optimizeImage(mobileSlides[slideIndex % mobileSlides.length], 800)}
                  alt={`Banner ${slideIndex + 1}`}
                  fetchPriority={slideIndex === 0 ? "high" : "auto"}
                  decoding="async"
                  className="block h-full w-full object-cover sm:hidden"
                />
              )}
            </Link>

            {totalSlides > 1 && (
              <>
                <button
                  onClick={() => setSlideIndex((prev) => (prev - 1 + totalSlides) % totalSlides)}
                  aria-label="Previous slide"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-full bg-black/45 px-2.5 py-1 text-base text-white backdrop-blur-sm transition hover:bg-black/75 sm:left-4 sm:px-3 sm:py-1.5 sm:text-lg"
                >
                  ‹
                </button>
                <button
                  onClick={() => setSlideIndex((prev) => (prev + 1) % totalSlides)}
                  aria-label="Next slide"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-black/45 px-2.5 py-1 text-base text-white backdrop-blur-sm transition hover:bg-black/75 sm:right-4 sm:px-3 sm:py-1.5 sm:text-lg"
                >
                  ›
                </button>
                <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2">
                  {Array.from({ length: totalSlides }).map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSlideIndex(idx)}
                      aria-label={`Slide ${idx + 1}`}
                      className={`h-2 rounded-full transition-all ${idx === slideIndex ? "w-6 bg-white" : "w-2 bg-white/55 hover:bg-white/85"
                        }`}
                    />
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {/* Shop by Collection */}
        {aboveFoldLoading && collections.length === 0 ? (
          <section className="mb-10">
            <div className="mb-4 flex items-end justify-between">
              <div>
                <div className="h-3 w-24 animate-pulse rounded bg-stone-200/80" />
                <div className="mt-2 h-7 w-48 animate-pulse rounded bg-stone-200/80 sm:h-8" />
              </div>
              <div className="h-4 w-20 animate-pulse rounded bg-stone-200/80" />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="animate-pulse overflow-hidden rounded-2xl border border-stone-200/80 bg-white"
                >
                  <div className="aspect-[4/3] w-full bg-stone-200/80" />
                  <div className="flex items-center justify-between p-3 sm:p-4">
                    <div className="h-4 w-24 rounded bg-stone-200/80 sm:h-5" />
                    <div className="h-5 w-7 rounded-full bg-stone-200/80" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : collections.length > 0 && (
          <section className="mb-10">
            <div className="mb-4 flex items-end justify-between">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.2em] text-amber-800 uppercase">
                  Curated Drops
                </p>
                <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-stone-900 sm:text-3xl">
                  Shop by Collection
                </h2>
              </div>
              <Link
                href="/collections"
                className="text-sm font-semibold text-stone-800 transition hover:text-amber-800 hover:underline"
              >
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
              {collections.slice(0, 4).map((col) => (
                <Link
                  key={col.id}
                  href={`/collections/${col.slug}`}
                  className="group relative overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-stone-100">
                    {col.imageUrl ? (
                      <img
                        src={optimizeImage(col.imageUrl, 600)}
                        alt={col.name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-stone-400">
                        {col.name}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between p-3 sm:p-4">
                    <h3 className="truncate font-[family-name:var(--font-display)] text-sm font-bold text-stone-900 sm:text-base">
                      {col.name}
                    </h3>
                    <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
                      {col.products.length}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Dynamic Best Sellers Row (managed from Dashboard) */}
        <CollectionSection slug="best-sellers" />

        {/* Featured Products Grid (Editorial Homepage) */}
        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.2em] text-amber-800 uppercase">
                New Season
              </p>
              <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-stone-900 sm:text-3xl">
                Featured Pieces
              </h2>
            </div>
            <Link
              href="/collections"
              className="text-sm font-semibold text-stone-800 transition hover:text-amber-800 hover:underline"
            >
              Browse All Collections →
            </Link>
          </div>

          {error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
          {status && <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700">{status}</p>}

          {loading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="animate-pulse rounded-2xl border border-stone-200/80 bg-white p-3 sm:p-4"
                >
                  <div className="mb-3 aspect-square w-full rounded-xl bg-stone-200/80" />
                  <div className="mb-1.5 flex gap-1">
                    <div className="h-4 w-14 rounded-full bg-stone-200/80" />
                    <div className="h-4 w-8 rounded-full bg-stone-200/80" />
                  </div>
                  <div className="h-4 w-3/4 rounded bg-stone-200/80 sm:h-6" />
                  <div className="mt-1.5 flex items-center justify-between">
                    <div className="h-5 w-16 rounded bg-stone-200/80 sm:h-7" />
                    <div className="h-4 w-12 rounded bg-stone-200/80" />
                  </div>
                  <div className="mt-3 h-8 w-full rounded-xl bg-stone-200/80 sm:mt-4 sm:h-10" />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500">
              No products available yet.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {products.slice(0, 8).map((p) => {
              const isSaved = wishlistIds.includes(p.id);
              return (
                <div
                  key={p.id}
                  className="group relative flex flex-col justify-between rounded-2xl border border-stone-200/80 bg-white p-3 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-4"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleWishlist(p.id)}
                    aria-label={isSaved ? "Remove from wishlist" : "Add to wishlist"}
                    className="absolute right-5 top-5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-stone-700 shadow-xs backdrop-blur-xs transition hover:scale-105 hover:bg-white"
                  >
                    <Heart
                      className={`h-4 w-4 transition ${isSaved ? "fill-rose-500 text-rose-500" : "text-stone-600"
                        }`}
                    />
                  </button>
                  <Link href={`/products/${p.id}`} className="block">
                    {p.imageUrl && (
                      <div className="mb-3 overflow-hidden rounded-xl bg-stone-100">
                        <img
                          src={optimizeImage(p.imageUrl, 500)}
                          alt={p.name}
                          loading="lazy"
                          decoding="async"
                          className="aspect-square w-full object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                    )}
                    <div className="mb-1.5 flex flex-wrap items-center gap-1">
                      {p.category && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 sm:text-xs">
                          {p.category.name}
                        </span>
                      )}
                      <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700 sm:text-xs">
                        {p.size}
                      </span>
                    </div>
                    <h3 className="line-clamp-1 font-[family-name:var(--font-display)] text-sm font-semibold text-stone-900 group-hover:underline sm:text-lg">
                      {p.name}
                    </h3>
                    <div className="mt-1 flex items-center justify-between">
                      <p className="text-base font-bold text-stone-900 sm:text-xl">${p.price}</p>
                      <p className={`text-[11px] font-medium sm:text-xs ${p.stock > 0 ? "text-emerald-700" : "text-red-500"}`}>
                        {p.stock > 0 ? `${p.stock} left` : "Sold out"}
                      </p>
                    </div>
                  </Link>

                  <button
                    onClick={() => addToCart(p)}
                    disabled={p.stock <= 0}
                    className={`mt-3 w-full rounded-xl px-3 py-2 text-xs font-semibold text-white transition active:scale-95 sm:mt-4 sm:py-2.5 sm:text-sm ${addedId === p.id
                        ? "bg-emerald-600"
                        : "bg-stone-900 hover:bg-amber-800 disabled:cursor-not-allowed disabled:bg-stone-300"
                      }`}
                  >
                    {p.stock <= 0 ? "Out of Stock" : addedId === p.id ? "Added ✓" : "Add to Cart"}
                  </button>
                </div>
              );
            })}
            </div>
          )}
        </section>

      </main>

      {wishlistToast && (
        <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg sm:text-sm">
          <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
          <span>{wishlistToast}</span>
        </div>
      )}
    </div>
  );
}
