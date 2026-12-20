"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { graphqlRequest } from "@/lib/graphql";

function HeaderContent() {
  const pathname = usePathname();
  const { totalItems, openCart } = useCart();
  const [username, setUsername] = useState<string | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [wishlistCount, setWishlistCount] = useState(0);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    function loadWishlistCount() {
      if (!localStorage.getItem("customer_token")) {
        setWishlistCount(0);
        return;
      }
      graphqlRequest<{ myWishlist: { id: string }[] }>(`{ myWishlist { id } }`)
        .then((data) => setWishlistCount((data.myWishlist || []).length))
        .catch(() => {});
    }

    function syncUser() {
      setUsername(localStorage.getItem("customer_username"));
      loadWishlistCount();
    }

    function handleWishlistChange(e: Event) {
      const detail = (e as CustomEvent<{ count?: number }>).detail;
      if (typeof detail?.count === "number") {
        setWishlistCount(detail.count);
      } else {
        loadWishlistCount();
      }
    }

    syncUser();
    window.addEventListener("customer_auth_change", syncUser);
    window.addEventListener("wishlist_change", handleWishlistChange);
    return () => {
      window.removeEventListener("customer_auth_change", syncUser);
      window.removeEventListener("wishlist_change", handleWishlistChange);
    };
  }, []);

  function handleLogout() {
    localStorage.removeItem("customer_token");
    localStorage.removeItem("customer_username");
    setUserMenuOpen(false);
    setMobileOpen(false);
    window.dispatchEvent(new Event("customer_auth_change"));
  }

  const initial = username ? username.charAt(0).toUpperCase() : "";

  return (
    <>
      <div className="bg-stone-900 px-4 py-1.5 text-center text-[10px] font-medium tracking-[0.2em] text-stone-200 uppercase sm:text-[11px]">
        New Season Collection · Free Express Shipping
      </div>

      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FAF8F5]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          {/* Brand */}
          <Link href="/" className="group flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-900 font-[family-name:var(--font-display)] text-base font-bold text-amber-200 shadow-xs transition group-hover:bg-amber-800">
              H
            </span>
            <div className="hidden leading-none sm:block">
              <span className="block font-[family-name:var(--font-display)] text-lg font-bold tracking-[0.12em] text-stone-900 sm:text-xl">
                HAUTECLOTH
              </span>
              <span className="block text-[9px] font-semibold tracking-[0.25em] text-stone-500 uppercase">
                Atelier & Apparel
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-7 text-sm font-medium text-stone-600 md:flex">
            <Link
              href="/collections"
              className={`transition hover:text-stone-900 ${
                pathname === "/collections" ? "font-semibold text-stone-900 underline decoration-amber-700 underline-offset-8" : ""
              }`}
            >
              Shop All
            </Link>
            <Link
              href="/collections/best-sellers"
              className={`transition hover:text-stone-900 ${
                pathname === "/collections/best-sellers" ? "font-semibold text-stone-900 underline decoration-amber-700 underline-offset-8" : ""
              }`}
            >
              Best Sellers
            </Link>
            <Link
              href="/orders"
              className={`transition hover:text-stone-900 ${
                pathname === "/orders" ? "font-semibold text-stone-900 underline decoration-amber-700 underline-offset-8" : ""
              }`}
            >
              My Orders
            </Link>
            <Link
              href="/wishlist"
              className={`inline-flex items-center gap-1.5 transition hover:text-stone-900 ${
                pathname === "/wishlist" ? "font-semibold text-stone-900 underline decoration-amber-700 underline-offset-8" : ""
              }`}
            >
              <Heart className={`h-4 w-4 ${pathname === "/wishlist" ? "fill-rose-500 text-rose-500" : ""}`} />
              <span>Wishlist</span>
              {wishlistCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-bold text-white">
                  {wishlistCount}
                </span>
              )}
            </Link>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {username ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-full border border-stone-200 bg-white py-1 pl-1.5 pr-3 text-xs font-medium text-stone-800 shadow-2xs transition hover:border-stone-400 sm:text-sm"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-700 text-xs font-bold text-white">
                    {initial}
                  </span>
                  <span className="max-w-[90px] truncate">{username}</span>
                  <span className="text-[10px] text-stone-400">▾</span>
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 overflow-hidden rounded-2xl border border-stone-200 bg-white py-1.5 shadow-lg">
                    <div className="border-b border-stone-100 px-4 py-2">
                      <p className="text-[11px] text-stone-400">Signed in as</p>
                      <p className="truncate text-sm font-semibold text-stone-900">{username}</p>
                    </div>
                    <Link
                      href="/orders"
                      onClick={() => setUserMenuOpen(false)}
                      className="block px-4 py-2 text-sm text-stone-700 hover:bg-stone-50"
                    >
                      My Orders
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="block w-full px-4 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className="whitespace-nowrap rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-800 transition hover:border-stone-900 sm:px-4 sm:text-sm"
              >
                Sign In
              </Link>
            )}

            <button
              type="button"
              onClick={openCart}
              className="flex items-center gap-2 rounded-full bg-stone-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-800 sm:px-4 sm:py-2 sm:text-sm"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
              <span>Cart</span>
              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[11px] font-bold text-stone-900">
                {totalItems}
              </span>
            </button>

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle menu"
              className="rounded-lg border border-stone-200 bg-white p-1.5 text-stone-700 md:hidden"
            >
              {mobileOpen ? (
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileOpen && (
          <div className="border-t border-stone-200 bg-white px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-2 text-sm font-medium text-stone-700">
              <Link href="/collections" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 hover:bg-stone-100">
                Shop All
              </Link>
              <Link href="/collections/best-sellers" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 font-semibold text-amber-800 hover:bg-amber-50">
                Best Sellers
              </Link>
              <Link href="/orders" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 hover:bg-stone-100">
                My Orders
              </Link>
              <Link href="/wishlist" onClick={() => setMobileOpen(false)} className="flex items-center justify-between rounded-lg px-3 py-2 hover:bg-stone-100">
                <span className="flex items-center gap-2">
                  <Heart className="h-4 w-4 text-rose-500" />
                  Wishlist
                </span>
                {wishlistCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-bold text-white">
                    {wishlistCount}
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  openCart();
                }}
                className="rounded-lg px-3 py-2 text-left hover:bg-stone-100"
              >
                Shopping Cart ({totalItems})
              </button>
            </nav>
          </div>
        )}
      </header>
    </>
  );
}

export function Header() {
  return (
    <Suspense fallback={<div className="h-16 border-b border-stone-200 bg-[#FAF8F5]" />}>
      <HeaderContent />
    </Suspense>
  );
}
