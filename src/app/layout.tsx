import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";

export const metadata: Metadata = {
  title: "Substation DC Battery Sizing | Muhammad Alif Fatih Rahman",
  description:
    "IEEE 1115, IEEE 485, and IEEE 946 stationary substation battery sizing platform with pure LaTeX formulation, live-formula 8-tab Excel export, and vector A4 PDF dossier.",
  icons: {
    icon: "/img/favicon.svg",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-white text-[#111827] antialiased selection:bg-[#015EEA] selection:text-white">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex flex-1 flex-col">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
