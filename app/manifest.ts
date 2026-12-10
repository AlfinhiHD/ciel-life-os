import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ciel Life OS",
    short_name: "Ciel",
    description:
      "Asisten personal 4-Time Mimikyu untuk nutrisi TKPI, habit control, Kanban, Learn Studio, dan Diablo Finance.",
    start_url: "/",
    display: "standalone",
    background_color: "#111015",
    theme_color: "#111015",
    icons: [
      {
        src: "/assets/ciel-avatar.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
