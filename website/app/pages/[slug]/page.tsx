import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GET_STATIC_PAGE } from "@/lib/queries";
import { optimizeImage } from "@/lib/image";

const GRAPHQL_URL =
  process.env.NEXT_PUBLIC_GRAPHQL_URL || "http://localhost:8000/graphql/";

type PageSection = {
  heading: string;
  body: string;
  imageUrl?: string;
};

type StaticPageData = {
  id: string;
  title: string;
  slug: string;
  imageUrl?: string;
  sections: PageSection[] | string;
  updatedAt: string;
};

function parseSections(raw: PageSection[] | string | null | undefined): PageSection[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function fetchStaticPage(slug: string): Promise<StaticPageData | null> {
  try {
    const res = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: GET_STATIC_PAGE,
        variables: { slug },
      }),
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data?.staticPage || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await fetchStaticPage(slug);
  if (!page) {
    return { title: "Page Not Found" };
  }
  const sections = parseSections(page.sections);
  const firstBody = sections[0]?.body || `${page.title} — HAUTECLOTH`;
  return {
    title: page.title,
    description: firstBody.slice(0, 155),
    openGraph: page.imageUrl
      ? { images: [{ url: page.imageUrl, alt: page.title }] }
      : undefined,
  };
}

export default async function DynamicStaticPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await fetchStaticPage(slug);
  if (!page) {
    notFound();
  }

  const sections = parseSections(page.sections);
  const formattedDate = page.updatedAt
    ? new Date(page.updatedAt).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : "";

  return (
    <main className="mx-auto max-w-3xl px-6 py-12 text-stone-800">
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-stone-900">
        {page.title}
      </h1>
      {formattedDate && (
        <p className="mt-2 text-xs text-stone-500">
          Last updated: {formattedDate}
        </p>
      )}

      {page.imageUrl && (
        <div className="mt-6 overflow-hidden rounded-2xl border border-stone-200 bg-stone-100">
          <img
            src={optimizeImage(page.imageUrl, 1200)}
            alt={page.title}
            className="max-h-96 w-full object-cover"
          />
        </div>
      )}

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-stone-700">
        {sections.map((sec, idx) => (
          <section key={idx}>
            {sec.heading && (
              <h2 className="text-base font-semibold text-stone-900">
                {sec.heading}
              </h2>
            )}
            {sec.body && (
              <p className="mt-2 whitespace-pre-line">{sec.body}</p>
            )}
            {sec.imageUrl && (
              <div className="mt-4 overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                <img
                  src={optimizeImage(sec.imageUrl, 900)}
                  alt={sec.heading || page.title}
                  loading="lazy"
                  decoding="async"
                  className="max-h-80 w-full object-cover"
                />
              </div>
            )}
          </section>
        ))}
      </div>

      <div className="mt-10 border-t border-stone-200 pt-6">
        <Link
          href="/"
          className="text-xs font-semibold text-stone-700 hover:text-stone-900 hover:underline"
        >
          ← Back to Store
        </Link>
      </div>
    </main>
  );
}
