import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { PomodoroProvider } from "@/components/PomodoroProvider";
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
    "Asisten personal 4-Time Mimikyu: kalori TKPI, tapering habit, sholat, Kanban, Learn Studio, & Ciel Finance.",
};

export const viewport: Viewport = {
  themeColor: "#111015",
  width: "device-width",
  initialScale: 1,
};

const THEME_INIT_SCRIPT = `(function(){try{var d=document.documentElement;var p=localStorage.getItem('ciel_time_theme');if(!p){var m=document.cookie.match(/(?:^|; )ciel_time_theme=([^;]*)/);if(m)p=decodeURIComponent(m[1]);}var k=(p==='morning'||p==='daylight'||p==='sunset'||p==='night'||p==='lucario'||p==='lucario-light')?p:'';if(!k){var w=new Date(Date.now()+7*3600000).getUTCHours();k=(w>=4&&w<=10)?'morning':(w>=11&&w<=15)?'daylight':(w>=16&&w<=18)?'sunset':'night';}d.setAttribute('data-time-theme',k);var f=localStorage.getItem('ciel_font_scale');if(!f){var fm=document.cookie.match(/(?:^|; )ciel_font_scale=([^;]*)/);if(fm)f=decodeURIComponent(fm[1]);}var fk=(f==='compact'||f==='normal'||f==='large'||f==='xl')?f:'normal';d.setAttribute('data-font-scale',fk);var lm=localStorage.getItem('ciel_live_motion');d.setAttribute('data-live-motion',lm==='off'?'off':'on');}catch(e){}})();`;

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
      data-font-scale="normal"
      data-live-motion="on"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <PomodoroProvider>{children}</PomodoroProvider>
      </body>
    </html>
  );
}
