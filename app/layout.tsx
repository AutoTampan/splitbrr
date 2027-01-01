import type { Metadata } from "next";
import { Lilita_One, Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { PageMotion } from "@/components/page-motion";
import { StayReady } from "@/components/stay-ready";
import { Toaster } from "@/components/toaster";
import { ThemeKeeper } from "@/components/theme-keeper";
import { Visits } from "@/components/visits";
import { applyTheme } from "@/lib/theme";
import "./globals.css";

const lilita = Lilita_One({ variable: "--font-lilita", subsets: ["latin"], weight: "400" });
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Splitbrr",
  description: "Patungan beres sebelum bubar. Tiap orang tahu bayar berapa, dan kenapa segitu.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      data-theme="light"
      suppressHydrationWarning
      className={`${lilita.variable} ${jakarta.variable} antialiased`}
    >
      <head>
        {/* Runs before the first paint, so a saved dark theme never flashes white. */}
        <script dangerouslySetInnerHTML={{ __html: `(${applyTheme})()` }} />
      </head>
      <body className="font-sans">
        <ThemeKeeper />
        <StayReady />
        <Toaster />
        <Suspense>
          <PageMotion />
        </Suspense>
        <div className="mx-auto flex min-h-dvh max-w-[430px] flex-col overflow-x-clip">{children}</div>
        {/* Only Vercel serves the script this needs. */}
        {process.env.VERCEL && (
          <Suspense>
            <Visits />
          </Suspense>
        )}
      </body>
    </html>
  );
}
