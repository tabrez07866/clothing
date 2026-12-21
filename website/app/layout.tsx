import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Playfair_Display } from "next/font/google";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CartDrawer } from "@/components/CartDrawer";
import { CartProvider } from "@/context/CartContext";
import { WishlistProvider } from "@/context/WishlistContext";
import Script from "next/script";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://hautecloth.netlify.app";

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "HAUTECLOTH — Modern Clothing Store",
    template: "%s | HAUTECLOTH",
  },
  description:
    "Curated fashion, everyday essentials, and seasonal clothing drops at HAUTECLOTH.",
  keywords: [
    "HAUTECLOTH",
    "clothing store",
    "modern fashion",
    "everyday essentials",
    "hoodies",
    "streetwear",
    "online clothing shop",
  ],
  authors: [{ name: "HAUTECLOTH" }],
  creator: "HAUTECLOTH",
  publisher: "HAUTECLOTH",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "HAUTECLOTH",
    title: "HAUTECLOTH — Modern Clothing Store",
    description:
      "Curated fashion, everyday essentials, and seasonal clothing drops.",
  },
  twitter: {
    card: "summary_large_image",
    title: "HAUTECLOTH — Modern Clothing Store",
    description:
      "Curated fashion, everyday essentials, and seasonal clothing drops.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: "DVcmgUrCbIFgp3AQxOcPtLpL8DFTzrVWXeDiH-FSccE",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${playfair.variable} h-full antialiased`}
    >
      <head>
        <link
          rel="preconnect"
          href="https://res.cloudinary.com"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#FAF8F5] text-stone-900">
        {GTM_ID && (
          <>
            <noscript>
              <iframe
                src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
                height="0"
                width="0"
                style={{ display: "none", visibility: "hidden" }}
              />
            </noscript>
            <Script
              id="gtm-script"
              strategy="afterInteractive"
              dangerouslySetInnerHTML={{
                __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');`,
              }}
            />
          </>
        )}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              {
                "@context": "https://schema.org",
                "@type": "Organization",
                name: "HAUTECLOTH",
                url: SITE_URL,
                email: "support@hautecloth.com",
              },
              {
                "@context": "https://schema.org",
                "@type": "WebSite",
                name: "HAUTECLOTH",
                url: SITE_URL,
                potentialAction: {
                  "@type": "SearchAction",
                  target: `${SITE_URL}/?search={search_term_string}`,
                  "query-input": "required name=search_term_string",
                },
              },
            ]).replace(/</g, "\\u003c"),
          }}
        />
        <CartProvider>
          <WishlistProvider>
            <Header />
            <div className="flex-1">{children}</div>
            <Footer />
            <CartDrawer />
          </WishlistProvider>
        </CartProvider>
      </body>
    </html>
  );
}
