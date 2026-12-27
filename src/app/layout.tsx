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

// Resolve before first paint. Read-only bootstrap also works with blocked storage.
const initializeTheme = `(() => {
  let mode;
  try { mode = localStorage.getItem("alif_v3_mode"); } catch {}
  const saved = mode === "light" || mode === "dark";
  const root = document.documentElement;
  root.dataset.mode = saved ? mode : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  root.dataset.modeSource = saved ? "saved" : "system";
})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: initializeTheme }} /></head>
      <body className="flex min-h-screen flex-col bg-canvas text-ink antialiased selection:bg-brand selection:text-on-brand">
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
