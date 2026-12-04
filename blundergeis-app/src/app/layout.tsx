import type { Metadata } from "next";
import { Cinzel, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { PumpkinIntro } from "@/components/pumpkin-intro";
import { PUMPKIN_INTRO_BOOT_SCRIPT } from "@/components/pumpkin-intro-boot";
import { AnalysisLoadingScreen } from "@/components/analysis-loading-screen";

// globals.css maps --font-sans / --font-mono to these variables.
const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });
// Engraved gothic serif for headings and popup titles (font-display).
const cinzel = Cinzel({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-cinzel" });

export const metadata: Metadata = {
  title: "BlunderGeist",
  description: "Turn your GitHub PRs into chess game reviews. Score commits with Brilliant, Best, and Blunder badges.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${cinzel.variable} h-full antialiased`}
      // The intro boot script sets data-intro on <html> before hydration.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PUMPKIN_INTRO_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        {children}
        {/* Lives here, not in a page, so it stays up from Review PR until the review page is ready. */}
        <AnalysisLoadingScreen />
        <PumpkinIntro />
      </body>
    </html>
  );
}
