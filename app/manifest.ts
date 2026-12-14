import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ciel Life OS",
    short_name: "Ciel",
    description:
      "Asisten personal 4-Time Mimikyu untuk nutrisi TKPI, habit control, Kanban, Learn Studio, dan Ciel Finance.",
    start_url: "/",
    display: "standalone",
    background_color: "#111015",
    theme_color: "#111015",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
