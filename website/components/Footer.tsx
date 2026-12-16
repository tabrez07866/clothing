import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-stone-200 bg-stone-900 text-stone-300">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-6 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <h3 className="font-[family-name:var(--font-display)] text-lg font-bold tracking-wide text-white">
            HAUTECLOTH
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-stone-400">
            Curated everyday essentials and seasonal drops crafted for comfort and style.
          </p>
        </div>

        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-stone-400">
            Quick Links
          </p>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/" className="hover:text-white">
                Shop Collection
              </Link>
            </li>
            <li>
              <Link href="/wishlist" className="hover:text-white">
                My Wishlist
              </Link>
            </li>
            <li>
              <Link href="/orders" className="hover:text-white">
                Track Orders
              </Link>
            </li>
            <li>
              <Link href="/checkout" className="hover:text-white">
                Checkout
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-stone-400">
            Legal &amp; Policies
          </p>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/privacy" className="hover:text-white">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-white">
                Terms of Service
              </Link>
            </li>
            <li>
              <Link href="/copyright" className="hover:text-white">
                Copyright &amp; DMCA
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-stone-400">
            Support
          </p>
          <p className="text-sm text-stone-400">support@hautecloth.com</p>
          <p className="mt-1 text-xs text-stone-500">Mon – Sat · 9 AM – 6 PM</p>
        </div>
      </div>

      <div className="border-t border-stone-800 px-6 py-4">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 text-xs text-stone-500 sm:flex-row">
          <p>© 2026 HAUTECLOTH. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/privacy" className="hover:text-stone-300">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-stone-300">
              Terms of Service
            </Link>
            <Link href="/copyright" className="hover:text-stone-300">
              Copyright &amp; DMCA
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
