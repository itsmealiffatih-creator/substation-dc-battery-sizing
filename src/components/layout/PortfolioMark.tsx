export const PORTFOLIO_URL = "https://engineer-portofolio-v2.vercel.app";

export const PORTFOLIO_META = {
  name: "Muhammad Alif Fatih Rahman",
  shortName: "Alif Fatih",
  roleTitle: "Professional Electrical Engineer",
  footerRole: "High-Voltage Electrical Engineer",
  email: "itsme.aliffatih@gmail.com",
  linkedin: "https://www.linkedin.com/in/muhammadaliffatih/",
  location: "Depok, West Java, Indonesia",
  timezone: "WIB / UTC+7",
  projectsCount: "17",
  calculatorsCount: "7",
  articlesCount: "7",
} as const;

export const PORTFOLIO_NAV_ITEMS = [
  { label: "Overview", href: `${PORTFOLIO_URL}/` },
  { label: "Projects", href: `${PORTFOLIO_URL}/projects/`, count: PORTFOLIO_META.projectsCount },
  { label: "Calculators", href: `${PORTFOLIO_URL}/calculators/`, count: PORTFOLIO_META.calculatorsCount, active: true },
  { label: "Research", href: `${PORTFOLIO_URL}/thoughts/`, count: PORTFOLIO_META.articlesCount },
  { label: "About", href: `${PORTFOLIO_URL}/about/` },
] as const;

export function PortfolioMark({
  size = 34,
  alt = PORTFOLIO_META.name,
  className = "h-9 w-9 shrink-0 transition-transform duration-200 group-hover:scale-105",
}: {
  size?: number;
  alt?: string;
  className?: string;
}) {
  return (
    <>
      <img
        src="/img/logo.svg"
        alt={alt}
        width={size}
        height={size}
        className={`light-only ${className}`}
      />
      <img
        src="/img/logo-white.svg"
        alt={alt}
        width={size}
        height={size}
        className={`dark-only ${className}`}
      />
    </>
  );
}
