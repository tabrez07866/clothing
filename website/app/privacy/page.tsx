import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How HAUTECLOTH collects, uses, and protects your account, cart, and order information.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12 text-stone-800">
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-stone-900">
        Privacy Policy
      </h1>
      <p className="mt-2 text-xs text-stone-500">
        Last updated: December 16, 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-stone-700">
        <section>
          <h2 className="text-base font-semibold text-stone-900">
            1. Information We Collect
          </h2>
          <p className="mt-2">
            When you create an account, add items to your wishlist, or place an
            order on HAUTECLOTH, we collect only the information needed to
            process your requests — such as your username, email address,
            shipping details, and order history.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-stone-900">
            2. Local Storage &amp; Session Data
          </h2>
          <p className="mt-2">
            We store your shopping cart and authentication token in your
            browser&apos;s local storage so your cart stays saved across page
            refreshes and your account remains signed in.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-stone-900">
            3. How We Use Your Data
          </h2>
          <p className="mt-2">
            Your information is used strictly to fulfill orders, show order
            tracking updates, maintain your saved wishlist, and provide customer
            support. We do not sell your personal information to third parties.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-stone-900">
            4. Contact Us
          </h2>
          <p className="mt-2">
            For data deletion or privacy questions, email{" "}
            <span className="font-medium text-stone-900">
              support@hautecloth.com
            </span>
            .
          </p>
        </section>
      </div>

      <div className="mt-10 border-t border-stone-200 pt-6 text-sm">
        <Link href="/" className="font-semibold text-stone-900 hover:underline">
          ← Back to Shop
        </Link>
      </div>
    </main>
  );
}
