import type { Metadata } from "next";
import { Lilita_One, Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { PageMotion } from "@/components/page-motion";
import "./globals.css";

const lilita = Lilita_One({ variable: "--font-lilita", subsets: ["latin"], weight: "400" });
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Splitbrr",
  description: "Patungan beres sebelum bubar. Tiap orang tahu bayar berapa, dan kenapa segitu.",
};

// Runs before the first paint, so a saved dark theme never flashes white.
const applyTheme = `(function(){var t;try{t=localStorage.getItem("splitbrr-theme")}catch(e){}
document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      data-theme="light"
      suppressHydrationWarning
      className={`${lilita.variable} ${jakarta.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: applyTheme }} />
      </head>
      <body className="font-sans">
        <Suspense>
          <PageMotion />
        </Suspense>
        <div className="mx-auto flex min-h-dvh max-w-[430px] flex-col overflow-x-clip">{children}</div>
      </body>
    </html>
  );
}
