"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Mail, ShieldCheck, Truck } from "lucide-react";
import { graphqlRequest } from "@/lib/graphql";
import { GET_STATIC_PAGES } from "@/lib/queries";

type FooterStaticPage = {
  id: string;
  title: string;
  slug: string;
  showInFooter: boolean;
};

export function Footer() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [footerPages, setFooterPages] = useState<FooterStaticPage[]>([]);

  useEffect(() => {
    graphqlRequest<{ staticPages: FooterStaticPage[] }>(GET_STATIC_PAGES)
      .then((data) => {
        setFooterPages((data.staticPages || []).filter((p) => p.showInFooter));
      })
      .catch(() => {});
  }, []);

  function handleSubscribe(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
  }

  return (
    <footer className="mt-6 border-t border-stone-800 bg-[#141210] text-stone-300 sm:mt-16">
      {/* Top Newsletter & Brand Promise Strip */}
      <div className="border-b border-stone-800/80">
        <div className="flex w-full flex-col justify-between gap-5 px-4 py-7 sm:px-8 sm:py-10 lg:flex-row lg:items-center lg:px-14">
          <div className="max-w-md">
            <p className="text-[11px] font-semibold tracking-[0.22em] text-amber-400 uppercase">
              Join The Atelier
            </p>
            <h3 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold text-white sm:text-3xl">
              Early access to new drops &amp; private offers.
            </h3>
            <p className="mt-1.5 text-sm text-stone-400">
              No spam—just seasonal lookbooks and 10% off your first order.
            </p>
          </div>

          <div className="w-full max-w-md">
            {subscribed ? (
              <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-950/40 px-4 py-3.5 text-sm font-medium text-emerald-300">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                <span>You&apos;re on the list! Use code SAVE10 at checkout.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email address"
                    aria-label="Email address for newsletter"
                    className="w-full rounded-full border border-stone-700 bg-stone-900/90 py-3 pl-10 pr-4 text-sm text-white placeholder:text-stone-400 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-6 py-3 text-sm font-semibold text-stone-950 transition hover:bg-amber-300"
                >
                  <span>Join</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Main Footer Columns */}
      <div className="grid w-full grid-cols-2 gap-6 px-4 py-8 sm:gap-8 sm:px-8 sm:py-12 lg:grid-cols-4 lg:gap-12 lg:px-14">
        <div className="col-span-2 lg:col-span-1">
          <Link
            href="/"
            className="inline-block font-[family-name:var(--font-display)] text-xl font-bold tracking-[0.14em] text-white"
          >
            HAUTECLOTH
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-stone-400">
            Curated everyday essentials and seasonal drops crafted for timeless silhouettes, effortless comfort, and modern wardrobes.
          </p>
          <div className="mt-5">
            <p className="mb-2.5 text-[11px] font-semibold tracking-[0.18em] text-stone-400 uppercase">
              Follow Us
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="HAUTECLOTH on Instagram"
                title="Instagram"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-stone-700 bg-stone-900 text-stone-300 transition hover:border-amber-400 hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                  <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5zm9.1 1.45a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z" />
                </svg>
              </a>
              <a
                href="https://x.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="HAUTECLOTH on X"
                title="X"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-stone-700 bg-stone-900 text-stone-300 transition hover:border-amber-400 hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="HAUTECLOTH on Facebook"
                title="Facebook"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-stone-700 bg-stone-900 text-stone-300 transition hover:border-amber-400 hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                  <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.87.24-1.46 1.5-1.46h1.6V4.96c-.28-.04-1.23-.12-2.34-.12-2.31 0-3.9 1.41-3.9 4v2.16H7.7v3h2.66v8h3.14z" />
                </svg>
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="HAUTECLOTH on YouTube"
                title="YouTube"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-stone-700 bg-stone-900 text-stone-300 transition hover:border-amber-400 hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                  <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.6 15.6V8.4l6.2 3.6-6.2 3.6z" />
                </svg>
              </a>
              <a
                href="https://wa.me/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Chat with HAUTECLOTH on WhatsApp"
                title="WhatsApp"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-stone-700 bg-stone-900 text-stone-300 transition hover:border-emerald-400 hover:text-emerald-300"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.12c-.24.68-1.42 1.31-1.97 1.39-.51.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.29-5.06-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.6-.37.8-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.18-.31.4-.45.53-.15.15-.3.31-.13.61.17.3.76 1.26 1.64 2.04 1.13 1.01 2.08 1.32 2.38 1.47.3.15.48.12.66-.08.18-.2.76-.89.96-1.19.2-.3.41-.25.68-.15.27.1 1.75.83 2.05.98.3.15.5.22.57.35.08.13.08.73-.16 1.41z" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        <div>
          <p className="mb-3.5 text-xs font-semibold tracking-[0.18em] text-stone-400 uppercase">
            Shop
          </p>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/collections/all" className="text-stone-300 transition hover:text-white">
                Shop All
              </Link>
            </li>
            <li>
              <Link href="/collections/best-sellers" className="text-stone-300 transition hover:text-white">
                Best Sellers
              </Link>
            </li>
            <li>
              <Link href="/collections" className="text-stone-300 transition hover:text-white">
                All Collections
              </Link>
            </li>
            <li>
              <Link href="/wishlist" className="text-stone-300 transition hover:text-white">
                My Wishlist
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="mb-3.5 text-xs font-semibold tracking-[0.18em] text-stone-400 uppercase">
            Care &amp; Policies
          </p>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/orders" className="text-stone-300 transition hover:text-white">
                Track Orders
              </Link>
            </li>
            <li>
              <Link href="/checkout" className="text-stone-300 transition hover:text-white">
                Checkout
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="text-stone-300 transition hover:text-white">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="text-stone-300 transition hover:text-white">
                Terms of Service
              </Link>
            </li>
            <li>
              <Link href="/copyright" className="text-stone-300 transition hover:text-white">
                Copyright &amp; DMCA
              </Link>
            </li>
            {footerPages.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/pages/${p.slug}`}
                  className="text-stone-300 transition hover:text-white"
                >
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="col-span-2 lg:col-span-1">
          <p className="mb-3.5 text-xs font-semibold tracking-[0.18em] text-stone-400 uppercase">
            Customer Support
          </p>
          <a
            href="mailto:support@hautecloth.com"
            className="text-sm font-medium text-white transition hover:text-amber-300"
          >
            support@hautecloth.com
          </a>
          <p className="mt-1 text-xs text-stone-400">Mon – Sat · 9:00 AM – 6:00 PM</p>

          <div className="mt-4 space-y-2 rounded-xl border border-stone-800 bg-stone-900/60 p-3 text-xs text-stone-300">
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 shrink-0 text-amber-400" />
              <span>Free express shipping over $75</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>7-day hassle-free exchanges</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal & Payment Strip */}
      <div className="border-t border-stone-800/80 bg-black/20">
        <div className="flex w-full flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-stone-400 sm:flex-row sm:px-8 lg:px-14">
          <p>© 2026 HAUTECLOTH Atelier. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-2">
            {["VISA", "MASTERCARD", "UPI", "COD"].map((method) => (
              <span
                key={method}
                className="rounded-md border border-stone-700 bg-stone-900 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-stone-300"
              >
                {method}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
