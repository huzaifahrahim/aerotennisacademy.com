import type { MetadataRoute } from "next";

// Name and icon when the site is added to a phone's home screen
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aero Tennis Academy", short_name: "Aero Tennis", start_url: "/portal", display: "standalone",
    background_color: "#06170f", theme_color: "#06170f",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
