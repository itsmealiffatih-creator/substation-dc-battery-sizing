import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import type { ComplianceStatus } from "@/lib/engine/types";

export function StatusBadge({ status, label }: { status: ComplianceStatus; label?: string }) {
  const styles: Record<ComplianceStatus, { bg: string; fg: string; border: string; Icon: typeof CheckCircle2 }> = {
    PASS: { bg: "bg-pass-bg", fg: "text-pass-fg", border: "border-pass-fg/40", Icon: CheckCircle2 },
    WARN: { bg: "bg-warn-bg", fg: "text-warn-fg", border: "border-warn-fg/40", Icon: AlertTriangle },
    FAIL: { bg: "bg-fail-bg", fg: "text-fail-fg", border: "border-fail-fg/40", Icon: XCircle },
  };
  const cfg = styles[status];
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border px-2.5 py-0.5 font-display text-[11px] font-bold tracking-[0.04em] tabular ${cfg.bg} ${cfg.fg} ${cfg.border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label ?? status}</span>
    </span>
  );
}

export function TemplateBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-warn-fg/40 bg-warn-bg px-2.5 py-0.5 font-display text-[11px] font-bold tracking-[0.03em] text-warn-fg">
      <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>TEMPLATE — VERIFY OEM DATASHEET</span>
    </span>
  );
}
