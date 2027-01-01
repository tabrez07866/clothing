import Link from "next/link";
import { ArrowRight, ShoppingBag } from "lucide-react";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-[65vh] w-full items-center justify-center px-4 py-16 sm:px-8 lg:px-14">
      <div className="w-full max-w-lg rounded-3xl border border-stone-200/90 bg-white p-8 text-center shadow-xs sm:p-12">
        <p className="text-xs font-semibold tracking-[0.25em] text-amber-800 uppercase">
          404 · Page Not Found
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-bold text-stone-900 sm:text-4xl">
          This piece is out of the archive.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-stone-600">
          The page, product, or collection you&apos;re looking for may have moved or is no longer available.
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/collections/all"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-800"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Shop All</span>
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-stone-300 bg-white px-6 py-2.5 text-sm font-semibold text-stone-800 transition hover:border-stone-900"
          >
            <span>Back to Home</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </main>
  );
}
