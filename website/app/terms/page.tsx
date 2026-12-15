import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms and conditions governing purchases, accounts, and use of HAUTECLOTH.",
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12 text-stone-800">
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-stone-900">
        Terms of Service
      </h1>
      <p className="mt-2 text-xs text-stone-500">
        Last updated: December 16, 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-stone-700">
        <section>
          <h2 className="text-base font-semibold text-stone-900">
            1. Acceptance of Terms
          </h2>
          <p className="mt-2">
            By accessing or purchasing from HAUTECLOTH, you agree to these Terms
            of Service and all applicable laws.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-stone-900">
            2. Products, Pricing &amp; Availability
          </h2>
          <p className="mt-2">
            All product prices, descriptions, and stock counts are subject to
            change without notice. Orders are confirmed subject to item
            availability.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-stone-900">
            3. Customer Accounts
          </h2>
          <p className="mt-2">
            You are responsible for maintaining the confidentiality of your
            account credentials and for all activity under your account.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-stone-900">
            4. Contact
          </h2>
          <p className="mt-2">
            Questions about these terms may be sent to{" "}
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
