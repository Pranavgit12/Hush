import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Hush — Your campus. Your voice.",
    short_name: "Hush",
    description: "A student-focused space for campus conversations, communities, and discovery.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    background_color: "#0c0d0c",
    theme_color: "#0c0d0c",
    categories: ["social"],
    icons: [
      { src: "/icons/hush-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/hush-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/hush-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

