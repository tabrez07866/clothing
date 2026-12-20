"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, RotateCcw, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { optimizeImage } from "@/lib/image";

const TRUST_ITEMS = [
  {
    icon: Truck,
    title: "Free Express Delivery",
    subtitle: "Fast dispatch on every order",
  },
  {
    icon: RotateCcw,
    title: "7-Day Easy Returns",
    subtitle: "Hassle-free size exchanges",
  },
  {
    icon: ShieldCheck,
    title: "Premium Fabrics",
    subtitle: "Quality-checked atelier pieces",
  },
  {
    icon: Sparkles,
    title: "Curated Seasonal Drops",
    subtitle: "Limited small-batch styles",
  },
];

const LOOKBOOK_IMAGES = [
  {
    src: "https://res.cloudinary.com/dfhsv9xui/image/upload/v1797191993/cloths/wln9h1pqxymveujcfeqa.png",
    alt: "Soft Fleece Pullover",
    href: "/collections/all?search=pullover",
  },
  {
    src: "https://res.cloudinary.com/dfhsv9xui/image/upload/v1797192005/cloths/gwyfa2fa5i6p0rafk4ij.png",
    alt: "Pleated Wide Trousers",
    href: "/collections/all?search=trouser",
  },
  {
    src: "https://res.cloudinary.com/dfhsv9xui/image/upload/v1797192028/cloths/z9hisrxjl6p7czywz3yy.png",
    alt: "Urban Denim Jacket",
    href: "/collections/all?search=jacket",
  },
  {
    src: "https://res.cloudinary.com/dfhsv9xui/image/upload/v1797192017/cloths/uv7qvz1lnbineeozoefx.png",
    alt: "Oversized Knit Sweater",
    href: "/collections/all?search=sweater",
  },
];

export function TrustStrip() {
  return (
    <section className="my-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {TRUST_ITEMS.map(({ icon: Icon, title, subtitle }) => (
        <div
          key={title}
          className="flex items-center gap-3 rounded-2xl border border-stone-200/80 bg-white p-3.5 shadow-2xs sm:p-4"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-stone-900 sm:text-sm">
              {title}
            </p>
            <p className="truncate text-[11px] text-stone-500 sm:text-xs">
              {subtitle}
            </p>
          </div>
        </div>
      ))}
    </section>
  );
}

export function LookbookSection() {
  return (
    <section className="my-12 overflow-hidden rounded-3xl bg-stone-900 text-white shadow-lg">
      <div className="grid items-center md:grid-cols-2">
        <div className="p-7 sm:p-10 lg:p-12">
          <p className="text-[11px] font-semibold tracking-[0.22em] text-amber-300 uppercase">
            Editorial Lookbook
          </p>
          <h2 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-bold leading-tight sm:text-4xl">
            The Autumn Layering Edit
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-stone-300">
            Effortless coats, heavyweight fleece, and tailored trousers designed to
            mix, match, and elevate your everyday wardrobe.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/collections/all"
              className="rounded-full bg-amber-400 px-6 py-2.5 text-xs font-bold tracking-wide text-stone-900 uppercase transition hover:bg-amber-300"
            >
              Shop the Edit
            </Link>
            <Link
              href="/collections/best-sellers"
              className="rounded-full border border-stone-600 px-6 py-2.5 text-xs font-semibold tracking-wide text-white uppercase transition hover:border-white"
            >
              Best Sellers
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 bg-stone-800/60 p-4 sm:gap-3 sm:p-6">
          {LOOKBOOK_IMAGES.map((img) => (
            <Link
              key={img.alt}
              href={img.href}
              className="group overflow-hidden rounded-2xl bg-white"
            >
              <img
                src={optimizeImage(img.src, 400)}
                alt={img.alt}
                loading="lazy"
                decoding="async"
                className="aspect-square w-full object-contain transition duration-300 group-hover:scale-105"
              />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function VipOfferBanner() {
  const [email, setEmail] = useState("");
  const [joined, setJoined] = useState(false);
  const [copied, setCopied] = useState(false);

  function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setJoined(true);
  }

  function copyCode() {
    navigator.clipboard.writeText("HAUTE15");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section className="my-12 rounded-3xl border border-amber-200/80 bg-gradient-to-br from-amber-50 via-[#FAF8F5] to-stone-100 p-6 text-center shadow-xs sm:p-10">
      <p className="text-[11px] font-semibold tracking-[0.22em] text-amber-800 uppercase">
        HAUTECLOTH Insider Club
      </p>
      <h2 className="mt-2 font-[family-name:var(--font-display)] text-2xl font-bold text-stone-900 sm:text-3xl">
        Unlock 15% Off Your First Order
      </h2>
      <p className="mx-auto mt-2 max-w-md text-xs text-stone-600 sm:text-sm">
        Get early access to new seasonal drops, restock alerts, and members-only
        offers.
      </p>

      {joined ? (
        <div className="mx-auto mt-5 inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-emerald-200 bg-white px-5 py-3 shadow-xs">
          <span className="text-xs font-medium text-emerald-700 sm:text-sm">
            Welcome! Use code:
          </span>
          <span className="rounded-lg bg-stone-900 px-3 py-1 font-mono text-xs font-bold tracking-wider text-amber-300">
            HAUTE15
          </span>
          <button
            type="button"
            onClick={copyCode}
            className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700 hover:text-stone-900"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleJoin}
          className="mx-auto mt-5 flex max-w-md flex-col gap-2 sm:flex-row"
        >
          <input
            type="email"
            required
            placeholder="Enter your email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="flex-1 rounded-full border border-stone-300 bg-white px-4 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-900"
          />
          <button
            type="submit"
            className="rounded-full bg-stone-900 px-6 py-2.5 text-xs font-semibold tracking-wide text-white uppercase transition hover:bg-amber-800"
          >
            Claim 15% Off
          </button>
        </form>
      )}
    </section>
  );
}
