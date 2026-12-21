import type { Metadata } from "next";
import { Suspense } from "react";
import ProductDetailClient, { type Product } from "./ProductDetailClient";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://hautecloth.netlify.app";
const GRAPHQL_URL =
  process.env.NEXT_PUBLIC_GRAPHQL_URL || "http://localhost:8000/graphql/";

async function fetchProductServer(id: string): Promise<Product | null> {
  try {
    const res = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: `query ($id: ID!) {
          product(id: $id) {
            id name description price compareAtPrice size stock imageUrl galleryImages category { name }
            reviews { id authorName rating comment }
            variants { id sku price stock attributes }
          }
        }`,
        variables: { id },
      }),
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data?.product || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const product = await fetchProductServer(id);

  if (!product) {
    return {
      title: "Product",
      description: "Explore curated clothing and essentials at HAUTECLOTH.",
    };
  }

  const categoryText = product.category?.name
    ? `${product.category.name} · `
    : "";
  const description =
    product.description?.trim() ||
    `Shop ${product.name} (${categoryText}Size ${product.size}) for $${product.price} at HAUTECLOTH.`;
  const url = `${SITE_URL}/products/${product.id}`;

  return {
    title: product.name,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title: `${product.name} | HAUTECLOTH`,
      description,
      images: product.imageUrl ? [{ url: product.imageUrl, alt: product.name }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.name} | HAUTECLOTH`,
      description,
      images: product.imageUrl ? [product.imageUrl] : [],
    },
  };
}

async function ProductLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = await fetchProductServer(id);

  const reviews = product?.reviews || [];
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  const productJsonLd = product
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        image: product.imageUrl ? [product.imageUrl] : undefined,
        description:
          product.description?.trim() ||
          `Shop ${product.name} at HAUTECLOTH. Size ${product.size}.`,
        brand: {
          "@type": "Brand",
          name: "HAUTECLOTH",
        },
        category: product.category?.name || "Apparel",
        offers: {
          "@type": "Offer",
          url: `${SITE_URL}/products/${product.id}`,
          priceCurrency: "USD",
          price: product.price,
          availability:
            product.stock > 0
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
        },
        ...(avgRating
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: avgRating,
                reviewCount: reviews.length,
              },
            }
          : {}),
      }
    : null;

  const breadcrumbJsonLd = product
    ? {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: SITE_URL,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: product.name,
            item: `${SITE_URL}/products/${product.id}`,
          },
        ],
      }
    : null;

  return (
    <>
      {productJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(productJsonLd).replace(/</g, "\\u003c"),
          }}
        />
      )}
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <ProductDetailClient initialProduct={product} />
    </>
  );
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="w-full px-4 py-10 sm:px-8 lg:px-14">
          <div className="grid gap-10 md:grid-cols-2 animate-pulse">
            <div className="aspect-square rounded-2xl bg-stone-200/80" />
            <div className="space-y-4">
              <div className="h-8 w-2/3 rounded bg-stone-200/80" />
              <div className="h-6 w-24 rounded bg-stone-200/80" />
              <div className="h-24 w-full rounded bg-stone-200/80" />
            </div>
          </div>
        </main>
      }
    >
      <ProductLoader params={params} />
    </Suspense>
  );
}
