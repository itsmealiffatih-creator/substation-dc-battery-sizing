"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getLastProjectId } from "@/lib/storage/projects";

export function useActiveProjectId(): string {
  const pathname = usePathname() || "/";
  const [lastId, setLastId] = useState("gis-150kv-sample");
  const routeId = pathname.match(/^\/(?:calculator|output)\/([^/]+)/)?.[1];

  useEffect(() => {
    setLastId(getLastProjectId() ?? "gis-150kv-sample");
  }, [pathname]);

  return routeId ?? lastId;
}

export function WorkspaceNav({
  label,
  className,
  variant = "bar",
  onNavigate,
}: {
  label: string;
  className?: string;
  variant?: "bar" | "mobile";
  onNavigate?: () => void;
}) {
  const pathname = usePathname() || "/";
  const idForLink = useActiveProjectId();

  const links = [
    { href: "/", name: "Saved Projects", isCurrent: pathname === "/" },
    {
      href: `/calculator/${idForLink}`,
      name: "Input & Config",
      isCurrent: pathname.startsWith("/calculator/"),
    },
    {
      href: `/output/${idForLink}`,
      name: "Output",
      isCurrent: pathname.startsWith("/output/"),
    },
    { href: "/info", name: "Information", isCurrent: pathname === "/info" },
  ];

  return (
    <nav aria-label={label} className={className}>
      {links.map((item) => {
        if (variant === "mobile") {
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={onNavigate}
              aria-current={item.isCurrent ? "page" : undefined}
              className={`font-display px-3 py-2 rounded-[var(--radius-pill)] text-sm font-semibold transition-colors btn-press ${
                item.isCurrent
                  ? "bg-accent-soft text-accent-bright"
                  : "text-ink-muted hover:text-ink hover:bg-surface-elevated"
              }`}
            >
              {item.name}
            </Link>
          );
        }

        return (
          <Link
            key={item.name}
            href={item.href}
            onClick={onNavigate}
            aria-current={item.isCurrent ? "page" : undefined}
            className={`font-display inline-flex items-center px-2.5 py-1 rounded-[var(--nav-radius,10px)] text-[12.5px] transition-colors whitespace-nowrap btn-press ${
              item.isCurrent
                ? "bg-surface text-accent-bright font-semibold ring-1 ring-line shadow-[0_1px_2px_rgba(6,24,59,0.05)]"
                : "text-ink-muted hover:text-accent-bright hover:bg-surface/75 font-medium"
            }`}
          >
            {item.name}
          </Link>
        );
      })}
    </nav>
  );
}
