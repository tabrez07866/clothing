"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Heart, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { graphqlRequest } from "@/lib/graphql";
import { optimizeImage } from "@/lib/image";
import { GET_MY_WISHLIST_IDS, GET_SEARCH_SUGGESTIONS } from "@/lib/queries";

type SearchSuggestion = {
  id: string;
  name: string;
  price: string;
  imageUrl?: string | null;
}

function HeaderContent() {
  const pathname = usePathname();  
  const router = useRouter();
  const { totalItems, openCart } = useCart();
  const [username, setUsername] = useState<string | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const desktopSearchRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);

    const timer = setTimeout(async () => {
      try {
        const data = await graphqlRequest<{
          paginatedCollectionProducts: { items: SearchSuggestion[] };
        }>(GET_SEARCH_SUGGESTIONS, { search: q, perPage: 5 });

        if (!cancelled) {
          setSuggestions(data.paginatedCollectionProducts?.items || []);
          setShowSuggestions(true);
        }
      } catch {
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      const inDesktop = desktopSearchRef.current?.contains(target);
      const inMobile = mobileSearchRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setShowSuggestions(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setShowSuggestions(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);  

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    if (!userMenuOpen) return;
    function handleOutside(e: MouseEvent | TouchEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setUserMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [userMenuOpen]);

  useEffect(() => {
    function loadWishlistCount() {
      if (!localStorage.getItem("customer_token")) {
        setWishlistCount(0);
        return;
      }
      graphqlRequest<{ myWishlist: { product: { id: string } }[] }>(GET_MY_WISHLIST_IDS)
        .then((data) => setWishlistCount((data.myWishlist || []).length))
        .catch(() => { });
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

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    setShowSuggestions(false);
    setMobileOpen(false);
    router.push(q ? `/collections/all?search=${encodeURIComponent(q)}` : "/collections/all");
  }

  function renderSuggestionsDropdown() {
    if (!showSuggestions || searchQuery.trim().length < 2) return null;

    return (
      <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl">
        {searching ? (
          <p className="px-4 py-3 text-xs font-medium text-stone-500">Searching...</p>
        ) : suggestions.length === 0 ? (
          <p className="px-4 py-3 text-xs text-stone-500">
            No products found for &ldquo;{searchQuery.trim()}&rdquo;
          </p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {suggestions.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/products/${item.id}`}
                  onClick={() => setShowSuggestions(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 transition hover:bg-stone-50"
                >
                  {item.imageUrl ? (
                    <img
                      src={optimizeImage(item.imageUrl, 120)}
                      alt={item.name}
                      className="h-10 w-10 shrink-0 rounded-lg bg-stone-100 object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-[10px] text-stone-400">
                      No img
                    </div>
                  )}
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-stone-900">
                    {item.name}
                  </span>
                  <span className="shrink-0 text-sm font-bold text-stone-900">
                    ${item.price}
                  </span>
                </Link>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => {
                  setShowSuggestions(false);
                  router.push(`/collections/all?search=${encodeURIComponent(searchQuery.trim())}`);
                }}
                className="block w-full bg-stone-50 px-4 py-2.5 text-center text-xs font-semibold text-amber-800 transition hover:bg-stone-100"
              >
                View all results for &ldquo;{searchQuery.trim()}&rdquo; →
              </button>
            </li>
          </ul>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="bg-stone-900 px-4 py-1.5 text-center text-[10px] font-medium tracking-[0.2em] text-stone-200 uppercase sm:text-[11px]">
        New Season Collection · Free Express Shipping
      </div>

      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FAF8F5]/95 backdrop-blur-md">
        <div className="flex w-full items-center justify-between gap-3 px-4 py-3 sm:px-8 lg:px-14">
          {/* Left: Mobile Hamburger + Brand + Desktop Links */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-800 transition hover:bg-stone-100 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link href="/" className="group flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-900 font-[family-name:var(--font-display)] text-base font-bold text-amber-200 shadow-xs transition group-hover:bg-amber-800">
                H
              </span>
              <div className="hidden leading-none sm:block">
                <span className="block font-[family-name:var(--font-display)] text-lg font-bold tracking-[0.12em] text-stone-900">
                  HAUTECLOTH
                </span>
                <span className="block text-[9px] font-semibold tracking-[0.25em] text-stone-500 uppercase">
                  Atelier &amp; Apparel
                </span>
              </div>
            </Link>

            <nav className="ml-4 hidden items-center gap-5 text-sm font-medium text-stone-600 lg:flex">
              <Link
                href="/collections"
                className={`whitespace-nowrap transition hover:text-stone-900 ${pathname === "/collections"
                  ? "font-semibold text-stone-900 underline decoration-amber-700 underline-offset-8"
                  : ""
                  }`}
              >
                Shop All
              </Link>
              <Link
                href="/collections/best-sellers"
                className={`whitespace-nowrap transition hover:text-stone-900 ${pathname === "/collections/best-sellers"
                  ? "font-semibold text-stone-900 underline decoration-amber-700 underline-offset-8"
                  : ""
                  }`}
              >
                Best Sellers
              </Link>
            </nav>
          </div>

          {/* Center: Search Bar (Desktop) */}
          <div ref={desktopSearchRef} className="relative hidden max-w-md flex-1 md:block">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                placeholder="Search hoodies, shirts, essentials..."
                value={searchQuery}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-full border border-stone-200 bg-white py-2 pl-10 pr-4 text-sm text-stone-900 shadow-2xs outline-none transition focus:border-stone-900"
              />
            </form>
            {renderSuggestionsDropdown()}
          </div>

          {/* Right: Icons Only (from right: 1. Cart, 2. Account/User, 3. Wishlist) */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* 3rd from right: Wishlist Heart Icon + Bubble */}
            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-800 transition hover:border-stone-900 hover:bg-stone-50"
            >
              <Heart
                className={`h-4 w-4 ${pathname === "/wishlist" ? "fill-rose-500 text-rose-500" : ""
                  }`}
              />
              {wishlistCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-xs">
                  {wishlistCount}
                </span>
              )}
            </Link>

            {/* 2nd from right: Account / User Icon */}
            {username ? (
              <div ref={userMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  aria-label="Account menu"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-700 text-sm font-bold text-white ring-2 ring-amber-200 shadow-xs transition hover:bg-amber-800"
                >
                  {username.charAt(0).toUpperCase()}
                </button>

                {userMenuOpen && (
                  <div className="absolute -right-12 z-50 mt-2.5 w-56 overflow-hidden rounded-2xl border border-stone-200 bg-white py-1.5 shadow-xl sm:right-0">
                    <div className="border-b border-stone-100 px-4 py-2.5">
                      <p className="text-[11px] text-stone-400">Signed in as</p>
                      <p className="truncate text-sm font-semibold text-stone-900">{username}</p>
                    </div>
                    <Link
                      href="/account"
                      onClick={() => setUserMenuOpen(false)}
                      className="block px-4 py-3 text-sm font-medium text-stone-700 hover:bg-stone-50 sm:py-2.5"
                    >
                      My Account
                    </Link>
                    <Link
                      href="/orders"
                      onClick={() => setUserMenuOpen(false)}
                      className="block px-4 py-3 text-sm font-medium text-stone-700 hover:bg-stone-50 sm:py-2.5"
                    >
                      My Orders
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="block w-full px-4 py-3 text-left text-sm font-medium text-red-600 hover:bg-red-50 sm:py-2.5"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                aria-label="Sign in"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-800 transition hover:border-stone-900 hover:bg-stone-50"
              >
                <User className="h-4 w-4" />
              </Link>
            )}

            {/* 1st from right: Cart Icon + Bubble */}
            <button
              type="button"
              onClick={openCart}
              aria-label="Shopping cart"
              className="relative flex h-10 w-10 items-center justify-center rounded-full bg-stone-900 text-white shadow-xs transition hover:bg-amber-800"
            >
              <ShoppingBag className="h-4 w-4" />
              {totalItems > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-stone-900 shadow-xs">
                  {totalItems}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div ref={mobileSearchRef} className="relative border-t border-stone-100 px-4 py-2 md:hidden">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              placeholder="Search hoodies, shirts, essentials..."
              value={searchQuery}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-full border border-stone-200 bg-white py-2 pl-10 pr-4 text-sm text-stone-900 outline-none focus:border-stone-900"
            />
          </form>
          {renderSuggestionsDropdown()}
        </div>
      </header>

      {/* Mobile Left-Slide Hamburger Drawer (mirrors CartDrawer animation) */}
      <div
        className={`fixed inset-0 z-50 flex justify-start transition-all duration-300 md:hidden ${mobileOpen
          ? "visible pointer-events-auto opacity-100"
          : "invisible pointer-events-none opacity-0"
          }`}
      >
        {/* Backdrop */}
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity duration-300"
        />

        {/* Left Drawer Panel */}
        <aside
          className={`relative z-10 flex h-full w-4/5 max-w-xs flex-col bg-[#FAF8F5] shadow-2xl transition-transform duration-300 ease-out ${mobileOpen ? "translate-x-0" : "-translate-x-full"
            }`}
        >
          <div className="flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4">
            <span className="font-[family-name:var(--font-display)] text-lg font-bold tracking-[0.12em] text-stone-900">
              HAUTECLOTH
            </span>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <nav className="flex flex-1 flex-col gap-1.5 overflow-y-auto px-4 py-4 text-sm font-medium text-stone-800">
            <Link
              href="/collections"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-3.5 py-2.5 hover:bg-stone-200/60"
            >
              Shop All
            </Link>
            <Link
              href="/collections/best-sellers"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-3.5 py-2.5 font-semibold text-amber-800 hover:bg-amber-50"
            >
              Best Sellers
            </Link>
            <Link
              href="/orders"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-3.5 py-2.5 hover:bg-stone-200/60"
            >
              My Orders
            </Link>
            <Link
              href="/wishlist"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between rounded-xl px-3.5 py-2.5 hover:bg-stone-200/60"
            >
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
              className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left hover:bg-stone-200/60"
            >
              <span className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4" />
                Shopping Cart
              </span>
              {totalItems > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 text-[11px] font-bold text-stone-900">
                  {totalItems}
                </span>
              )}
            </button>
          </nav>

          <div className="border-t border-stone-200 bg-white p-4">
            {username ? (
              <div className="flex items-center justify-between">
                <span className="truncate text-xs font-semibold text-stone-700">
                  Hi, {username}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-xs font-semibold text-red-600 hover:underline"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="block w-full rounded-xl bg-stone-900 py-2.5 text-center text-xs font-semibold text-white uppercase"
              >
                Sign In
              </Link>
            )}
          </div>
        </aside>
      </div>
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
