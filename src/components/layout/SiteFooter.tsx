export function SiteFooter() {
  return (
    <footer className="no-print mt-auto bg-[#111827] py-8 text-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:px-6 md:flex-row lg:px-8">
        <div className="flex items-center gap-2.5 text-sm font-bold">
          <img src="/img/logo-white.svg" alt="" width={24} height={24} className="h-6 w-6 shrink-0" />
          <span>Muhammad Alif Fatih Rahman</span>
        </div>
        <div className="text-center text-xs text-[#9CA3AF]">
          © 2026 Muhammad Alif Fatih Rahman. All rights reserved.
        </div>
        <div className="flex items-center gap-5 text-xs text-[#9CA3AF]">
          <span className="font-mono">IEEE 1115 / 485 / 946 · IEC 62485-2</span>
          <a
            href="https://www.linkedin.com/in/muhammadaliffatih/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="LinkedIn"
            className="font-semibold text-white transition-colors hover:text-[#93C5FD]"
          >
            LinkedIn
          </a>
        </div>
      </div>
    </footer>
  );
}
