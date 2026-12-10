import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { resolveTimeTheme } from "@/lib/time-theme";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Ciel Life OS",
    template: "%s · Ciel Life OS",
  },
  description:
    "Asisten personal 4-Time Mimikyu: kalori TKPI, tapering habit, sholat, Kanban, Learn Studio, & Diablo Finance.",
};

export const viewport: Viewport = {
  themeColor: "#111015",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const phase = resolveTimeTheme("auto");
  return (
    <html
      lang="id"
      data-time-theme={phase.key}
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
