"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";
import { graphqlRequest } from "@/lib/graphql";
import { AuthModal } from "@/components/AuthModal";
import { trackEvent } from "@/lib/analytics";

type WishlistProductInfo = {
  id: string;
  name?: string;
  price?: string;
  category?: { name: string } | null;
};

type WishlistContextType = {
  wishlistIds: string[];
  togglingIds: string[];
  isWishlisted: (productId: string) => boolean;
  isToggling: (productId: string) => boolean;
  toggleWishlist: (product: WishlistProductInfo) => Promise<void>;
};

const WishlistContext = createContext<WishlistContextType | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [togglingIds, setTogglingIds] = useState<string[]>([]);
  const [loginPromptOpen, setLoginPromptOpen] = useState(false);
  const [pendingProduct, setPendingProduct] = useState<WishlistProductInfo | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(null), 2200);
  }

  useEffect(() => {
    function loadWishlist() {
      if (!localStorage.getItem("customer_token")) {
        setWishlistIds([]);
        return;
      }
      graphqlRequest<{ myWishlist: { product: { id: string } }[] }>(
        `{ myWishlist { product { id } } }`
      )
        .then((data) => {
          const ids = (data.myWishlist || []).map((w) => w.product.id);
          setWishlistIds(ids);
        })
        .catch(() => {});
    }

    loadWishlist();
    window.addEventListener("customer_auth_change", loadWishlist);
    return () => window.removeEventListener("customer_auth_change", loadWishlist);
  }, []);

  function isWishlisted(productId: string) {
    return wishlistIds.includes(productId);
  }

  function isToggling(productId: string) {
    return togglingIds.includes(productId);
  }

  async function toggleWishlist(product: WishlistProductInfo) {
    if (!localStorage.getItem("customer_token")) {
      setPendingProduct(product);
      setLoginPromptOpen(true);
      return;
    }
    if (togglingIds.includes(product.id)) return;

    setTogglingIds((prev) => [...prev, product.id]);
    const wasSaved = wishlistIds.includes(product.id);
    const nextIds = wasSaved
      ? wishlistIds.filter((id) => id !== product.id)
      : [...wishlistIds, product.id];

    setWishlistIds(nextIds);
    window.dispatchEvent(
      new CustomEvent("wishlist_change", { detail: { count: nextIds.length } })
    );
    showToast(wasSaved ? "Removed from wishlist" : "Added to wishlist");

    if (!wasSaved) {
      trackEvent("add_to_wishlist", {
        currency: "USD",
        value: Number(product.price || 0),
        items: [
          {
            item_id: product.id,
            item_name: product.name,
            item_category: product.category?.name,
            price: Number(product.price || 0),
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
        { productId: product.id }
      );
      const saved = res.toggleWishlist.saved;
      const synced = saved
        ? nextIds.includes(product.id)
          ? nextIds
          : [...nextIds, product.id]
        : nextIds.filter((id) => id !== product.id);
      setWishlistIds(synced);
      window.dispatchEvent(
        new CustomEvent("wishlist_change", { detail: { count: synced.length } })
      );
    } catch {
      setWishlistIds(wishlistIds);
      window.dispatchEvent(
        new CustomEvent("wishlist_change", { detail: { count: wishlistIds.length } })
      );
    } finally {
      setTogglingIds((prev) => prev.filter((id) => id !== product.id));
    }
  }

  return (
    <WishlistContext.Provider value={{ wishlistIds, togglingIds, isWishlisted, isToggling, toggleWishlist }}>
      {children}
      <AuthModal
        isOpen={loginPromptOpen}
        onClose={() => {
          setLoginPromptOpen(false);
          setPendingProduct(null);
        }}
        onSuccess={() => {
          if (pendingProduct) {
            toggleWishlist(pendingProduct);
            setPendingProduct(null);
          }
        }}
        title="Sign in to save to Wishlist"
        subtitle="Log in or create a free account to save this item right here."
      />
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg sm:text-sm">
          <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
          <span>{toast}</span>
        </div>
      )}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used inside WishlistProvider");
  return ctx;
}
