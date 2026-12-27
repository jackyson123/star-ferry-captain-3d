import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "香港天星小輪・泊岸王 3D · Star Ferry Captain 3D",
  description:
    "3D 維港天星小輪駕駛與泊岸街機遊戲：揸住綠色天星小輪橫渡維多利亞港，頂住側風、陣風同水流，鳴笛令貨躉同水警輪讓路，穿過航道光環門儲連擊，喺雙泊位之中揀空位用最溫柔嘅一吻泊岸！中環→尖沙咀、灣仔→尖沙咀、夜航強風挑戰、連泊挑戰雙程四條航線，解鎖船長稱號。A cel-shaded 3D Star Ferry docking arcade game across Victoria Harbour with horn yields, twin berths, boost gates, wind gusts, a marine police launch, a two-leg shuttle and captain ranks — built with Next.js, Three.js (PBR, reflections, bloom) and Web Audio.",
  applicationName: "Star Ferry Captain 3D",
  metadataBase: new URL("https://star-ferry-captain-3d.vercel.app"),
  authors: [{ name: "Jacky", url: "https://github.com/jackyson123" }],
  keywords: [
    "天星小輪",
    "香港天星小輪",
    "泊岸王",
    "維多利亞港",
    "維港",
    "尖沙咀碼頭",
    "中環碼頭",
    "Star Ferry",
    "Victoria Harbour",
    "Hong Kong",
    "香港",
    "3D game",
    "Three.js",
    "Next.js",
    "Web Audio",
    "街機",
    "arcade",
    "網頁遊戲",
  ],
  openGraph: {
    title: "香港天星小輪・泊岸王 3D · Star Ferry Captain 3D",
    description: "揸住天星小輪橫渡維港，鳴笛禮讓、穿光環門、揀空泊位，喺尖沙咀碼頭完美靠岸！",
    type: "website",
    locale: "zh_HK",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "香港天星小輪・泊岸王 3D",
    description: "揸住天星小輪橫渡維港，鳴笛禮讓、穿光環門、揀空泊位，喺尖沙咀碼頭完美靠岸！",
    images: ["/og.png"],
  },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#0b1a3a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant-HK">
      <body>{children}</body>
    </html>
  );
}
