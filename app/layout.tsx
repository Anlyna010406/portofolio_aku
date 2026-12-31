import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "@zakisheriff/liquid-glass/styles.css";
import "lenis/dist/lenis.css";
import { BOOT } from "@/lib/boot";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/site";
import "./globals.css";

const kalnia = localFont({
  src: "./fonts/kalnia.woff2",
  variable: "--font-kalnia",
  weight: "100 700",
});
const jost = localFont({
  src: "./fonts/jost.woff2",
  variable: "--font-jost",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
};

export const viewport: Viewport = {
  themeColor: "#131b3f",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      className={`${kalnia.variable} ${jost.variable}`}
      // Skrip di bawah menambah `data-intro` sebelum React sampai di sini.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
