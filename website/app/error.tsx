"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Storefront error boundary:", error);
  }, [error]);

  return (
    <main className="flex min-h-[65vh] w-full items-center justify-center px-4 py-16 sm:px-8 lg:px-14">
      <div className="w-full max-w-lg rounded-3xl border border-stone-200/90 bg-white p-8 text-center shadow-xs sm:p-12">
        <p className="text-xs font-semibold tracking-[0.25em] text-rose-700 uppercase">
          Something Went Wrong
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-bold text-stone-900">
          We couldn&apos;t load this page.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-stone-600">
          Please try again in a moment, or continue browsing our latest collection.
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-800"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Try Again</span>
          </button>
          <Link
            href="/collections/all"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-stone-300 bg-white px-6 py-2.5 text-sm font-semibold text-stone-800 transition hover:border-stone-900"
          >
            Browse Shop All
          </Link>
        </div>
      </div>
    </main>
  );
}
