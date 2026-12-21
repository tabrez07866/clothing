"use client";

import { useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { optimizeImage } from "@/lib/image";

const PROMO_DEALS = [
  {
    title: "Winter Hoodies",
    badge: "Min. 30% Off",
    image:
      "https://res.cloudinary.com/dfhsv9xui/image/upload/v1797191993/cloths/wln9h1pqxymveujcfeqa.png",
    href: "/collections/all?search=pullover",
  },
  {
    title: "Oxford Shirts",
    badge: "Under $45",
    image:
      "https://res.cloudinary.com/dfhsv9xui/image/upload/v1797191986/cloths/rpakedkixihazbtym6rc.png",
    href: "/collections/all?search=shirt&maxPrice=45",
  },
  {
    title: "Wide Trousers",
    badge: "Min. 40% Off",
    image:
      "https://res.cloudinary.com/dfhsv9xui/image/upload/v1797192005/cloths/gwyfa2fa5i6p0rafk4ij.png",
    href: "/collections/all?search=trouser",
  },
  {
    title: "Knit Sweaters",
    badge: "Min. 35% Off",
    image:
      "https://res.cloudinary.com/dfhsv9xui/image/upload/v1797192017/cloths/uv7qvz1lnbineeozoefx.png",
    href: "/collections/all?search=sweater",
  },
  {
    title: "Denim Jackets",
    badge: "Min. 50% Off",
    image:
      "https://res.cloudinary.com/dfhsv9xui/image/upload/v1797192028/cloths/z9hisrxjl6p7czywz3yy.png",
    href: "/collections/all?search=jacket",
  },
  {
    title: "Best Sellers",
    badge: "Extra 10% Off",
    image:
      "https://res.cloudinary.com/dfhsv9xui/image/upload/v1797192052/cloths/yd8desqmcmuyvu6mx7av.png",
    href: "/collections/best-sellers",
  },
  {
    title: "New Arrivals",
    badge: "Under $50",
    image:
      "https://res.cloudinary.com/dfhsv9xui/image/upload/v1797192012/cloths/ascxkmxrmufaiyflemjs.png",
    href: "/collections/all?maxPrice=50",
  },
  {
    title: "Everyday Tees",
    badge: "Flat 25% Off",
    image:
      "https://res.cloudinary.com/dfhsv9xui/image/upload/v1797191999/cloths/prkolux4o1evejlcwvsr.png",
    href: "/collections/all",
  },
];

export function PromoDealsStrip() {
  const trackRef = useRef<HTMLDivElement | null>(null);

  function scrollBy(offset: number) {
    trackRef.current?.scrollBy({ left: offset, behavior: "smooth" });
  }

  return (
    <section className="relative mb-10 overflow-hidden rounded-2xl bg-gradient-to-r from-[#0B2EFF] via-[#1040FF] to-[#005BFF] p-4 shadow-md sm:rounded-3xl sm:p-5">
      <div className="mb-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2 text-white">
          <h2 className="text-lg font-bold tracking-tight sm:text-xl">
            Extra 10% Off
          </h2>
          <Sparkles className="h-4 w-4 text-amber-300" />
        </div>
        <Link
          href="/collections/all"
          className="text-xs font-semibold text-white/90 hover:text-white hover:underline sm:text-sm"
        >
          View All →
        </Link>
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => scrollBy(-320)}
          aria-label="Scroll deals left"
          className="absolute left-1 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white text-stone-900 shadow-lg transition hover:scale-105 sm:flex"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div
          ref={trackRef}
          className="flex gap-3 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {PROMO_DEALS.map((deal) => (
            <Link
              key={deal.title}
              href={deal.href}
              className="group w-36 shrink-0 sm:w-44"
            >
              <div className="overflow-hidden rounded-2xl bg-white shadow-xs transition duration-200 group-hover:-translate-y-0.5">
                <div className="aspect-[4/4] w-full overflow-hidden bg-stone-100">
                  <img
                    src={optimizeImage(deal.image, 400)}
                    alt={deal.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="bg-[#FFD814] px-2 py-1.5 text-center text-xs font-extrabold text-stone-900">
                  {deal.badge}
                </div>
              </div>
              <p className="mt-1.5 truncate text-center text-xs font-medium text-white sm:text-sm">
                {deal.title}
              </p>
            </Link>
          ))}
        </div>

        <button
          type="button"
          onClick={() => scrollBy(320)}
          aria-label="Scroll deals right"
          className="absolute right-1 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white text-stone-900 shadow-lg transition hover:scale-105 sm:flex"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </section>
  );
}
