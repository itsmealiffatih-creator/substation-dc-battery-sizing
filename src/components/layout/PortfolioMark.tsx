export const PORTFOLIO_URL = "https://engineer-portofolio-v2.vercel.app";

export function PortfolioMark() {
  return (
    <span aria-hidden="true" className="shrink-0">
      <img src="/img/logo.svg" alt="" width={32} height={32} className="light-only" />
      <img src="/img/logo-white.svg" alt="" width={32} height={32} className="dark-only" />
    </span>
  );
}
