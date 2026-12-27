"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getLastProjectId } from "@/lib/storage/projects";

export function WorkspaceNav({ label, className, onNavigate }: {
  label: string;
  className: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const [lastId, setLastId] = useState("gis-150kv-sample");
  const routeId = pathname.match(/^\/(?:calculator|output)\/([^/]+)/)?.[1];
  useEffect(() => {
    setLastId(getLastProjectId() ?? "gis-150kv-sample");
  }, [pathname]);
  const idForLink = routeId ?? lastId;
  const links = [
    ["/", "Overview"],
    [`/calculator/${idForLink}`, "Calculator"],
    [`/output/${idForLink}`, "Output & Report"],
    ["/info", "Standards / Info"],
  ];

  return (
    <nav aria-label={label} className={className}>
      {links.map(([href, name]) => {
        const isCurrent =
          href === "/"
            ? pathname === "/"
            : href === "/info"
              ? pathname === "/info"
              : href.startsWith("/calculator/")
                ? pathname.startsWith("/calculator/")
                : href.startsWith("/output/")
                  ? pathname.startsWith("/output/")
                  : pathname === href;
        return (
          <Link key={name} href={href} onClick={onNavigate}
            aria-current={isCurrent ? "page" : undefined}
            className="rounded px-2.5 py-1.5 text-sm text-ink-muted hover:bg-surface-elevated hover:text-ink aria-[current=page]:bg-surface-elevated aria-[current=page]:font-semibold aria-[current=page]:text-ink">
            {name}
          </Link>
        );
      })}
    </nav>
  );
}
