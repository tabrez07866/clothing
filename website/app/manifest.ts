import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HAUTECLOTH — Modern Clothing Store",
    short_name: "HAUTECLOTH",
    description:
      "Curated fashion, everyday essentials, and seasonal clothing drops.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF8F5",
    theme_color: "#1C1917",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
