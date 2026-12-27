import type { Metadata } from "next";
import "./globals.css";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { WorldProvider } from "@/components/layout/WorldProvider";

export const metadata: Metadata = {
  title: "Substation DC Battery Sizing | Muhammad Alif Fatih Rahman",
  description:
    "IEEE 1115, IEEE 485, and IEEE 946 stationary substation battery sizing platform with pure LaTeX formulation, live-formula 8-tab Excel export, and vector A4 PDF dossier.",
  icons: {
    icon: "/img/favicon.svg",
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var r=document.documentElement;var m=localStorage.getItem('alif_v3_mode');if(m!=='light'&&m!=='dark'){m='light';}r.dataset.world='a';r.dataset.mode=m;}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-world="a" data-mode="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen flex flex-col bg-canvas text-ink antialiased selection:bg-brand selection:text-on-brand">
        <WorldProvider>
          <a href="#main" className="skip-link">
            Skip to content
          </a>
          <SiteHeader />
          <main id="main" className="flex-grow flex flex-col min-w-0">
            {children}
          </main>
          <SiteFooter />
          <CommandPalette />
        </WorldProvider>
      </body>
    </html>
  );
}
