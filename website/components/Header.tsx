import Link from "next/link";

export function Header() {
  return (
    <>
      <div className="bg-stone-900 px-4 py-1.5 text-center text-[11px] font-medium tracking-wider text-stone-200 uppercase">
        New Season Drop · Free Express Shipping Available
      </div>
      <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-[#FAF8F5]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-900 font-[family-name:var(--font-display)] text-sm font-bold text-amber-200">
              H
            </span>
            <span className="font-[family-name:var(--font-display)] text-lg font-bold tracking-wide sm:text-xl">
              HAUTECLOTH
            </span>
          </Link>

          <nav className="flex items-center gap-3 text-xs font-medium text-stone-600 sm:gap-6 sm:text-sm">
            <Link href="/" className="transition hover:text-stone-900">
              Shop
            </Link>
            <Link
              href="/orders"
              className="rounded-full px-2.5 py-1 transition hover:bg-stone-200/60 hover:text-stone-900"
            >
              Track Orders
            </Link>
            <Link
              href="/#cart"
              className="rounded-full bg-stone-900 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-amber-800 sm:px-4 sm:text-sm"
            >
              Cart
            </Link>
          </nav>
        </div>
      </header>
    </>
  );
}
