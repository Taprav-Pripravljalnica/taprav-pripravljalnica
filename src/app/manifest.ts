import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Taprav Pripravljalnica",
    short_name: "Pripravljalnica",
    description: "Plan dela, recepti, merilni listi in odpisi za pripravljalnico Taprav.",
    lang: "sl",
    start_url: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/ikona-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/ikona-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/ikona-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/ikona-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
