import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Copyright & DMCA Policy",
  description:
    "Intellectual property rights, copyright notice, and DMCA takedown contact information for HAUTECLOTH.",
};

export default function CopyrightPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12 text-stone-800">
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-stone-900">
        Copyright &amp; Intellectual Property Policy
      </h1>
      <p className="mt-2 text-xs text-stone-500">
        Last updated: December 16, 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-stone-700">
        <section>
          <h2 className="text-base font-semibold text-stone-900">
            1. Ownership of Content
          </h2>
          <p className="mt-2">
            All original content published on HAUTECLOTH — including website
            design, layout, logos, product descriptions, graphics, and source
            code — is the exclusive property of HAUTECLOTH and is protected by
            applicable copyright and intellectual property laws. © 2026
            HAUTECLOTH. All rights reserved.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-stone-900">
            2. Permitted &amp; Prohibited Use
          </h2>
          <p className="mt-2">
            You may browse and share links to our store for personal,
            non-commercial shopping purposes. You may not copy, reproduce,
            republish, scrape, or commercially exploit any HAUTECLOTH brand
            assets, product imagery, or storefront code without prior written
            permission.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-stone-900">
            3. DMCA &amp; Copyright Infringement Notices
          </h2>
          <p className="mt-2">
            HAUTECLOTH respects the intellectual property rights of others and
            only publishes original or properly licensed materials. If you
            believe any content on this website infringes your copyright or
            trademark, please contact us directly before taking formal action so
            we can review and resolve it promptly:
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5">
            <li>
              <strong>Email:</strong> support@hautecloth.com
            </li>
            <li>
              <strong>Subject:</strong> Copyright / DMCA Notice
            </li>
            <li>
              Include your contact details, a description of the copyrighted
              work, and the exact URL on our site.
            </li>
          </ul>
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
