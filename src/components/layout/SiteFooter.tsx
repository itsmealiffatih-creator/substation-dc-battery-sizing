import { PORTFOLIO_URL, PortfolioMark } from "./PortfolioMark";
import { WorkspaceNav } from "./WorkspaceNav";

export function SiteFooter() {
  return (
    <footer className="no-print mt-auto border-t border-line bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid items-start gap-6 sm:grid-cols-[2fr_1.2fr_1fr]">
          <div className="flex items-center gap-3">
            <PortfolioMark />
            <div>
              <p className="text-sm font-semibold">Muhammad Alif Fatih Rahman</p>
              <p className="text-xs text-ink-muted">Electrical engineer · Sumbawa, Indonesia</p>
            </div>
          </div>
          <WorkspaceNav label="Footer" className="-ml-2.5 grid justify-items-start" />
          <div className="grid justify-items-start gap-2 text-sm text-brand-bright">
            <a className="hover:underline" href={PORTFOLIO_URL}>Portfolio</a>
            <a className="hover:underline" href="https://github.com/itsmealiffatih-creator">GitHub</a>
            <a className="hover:underline" href="https://www.linkedin.com/in/muhammadaliffatih/">LinkedIn</a>
          </div>
        </div>
        <p className="mt-6 border-t border-line pt-4 text-xs text-ink-muted">© 2026 Muhammad Alif Fatih Rahman. All rights reserved.</p>
      </div>
    </footer>
  );
}
