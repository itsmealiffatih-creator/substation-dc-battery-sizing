import type { BatteryProject, ProjectPurpose } from "@/lib/engine/types";

const FIELD_CLS =
  "eng-input rounded-[var(--radius-control)] border-border-strong bg-canvas font-secondary text-ink placeholder:text-ink-muted focus:border-ink";

export function Step1Project({
  project,
  onChange,
}: {
  project: BatteryProject;
  onChange: (next: BatteryProject) => void;
}) {
  const m = project.meta;
  const setMeta = (patch: Partial<BatteryProject["meta"]>) =>
    onChange({ ...project, meta: { ...m, ...patch } });

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500_000) {
      alert("Logo file must be <= 500 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setMeta({ companyLogoDataUrl: reader.result });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-line pb-3.5">
        <p className="mb-1 font-secondary text-[11px] font-bold uppercase tracking-[0.09em] text-ink-muted tabular-nums">
          Step 01 of 06
        </p>
        <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink sm:text-xl">
          Project &amp; EPC Document Control Title Block
        </h2>
        <p className="mt-1 font-secondary text-xs leading-relaxed text-ink-muted sm:text-[13px]">
          Populates the header across Page 3 Web Output, Excel Tab 01 Cover, and A4 PDF Dossier.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
            Project Name *
          </span>
          <input
            type="text"
            value={m.projectName}
            onChange={(e) => setMeta({ projectName: e.target.value })}
            className={FIELD_CLS}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
            Company / Engineer Brand (Consultant)
          </span>
          <input
            type="text"
            value={m.companyName}
            onChange={(e) => setMeta({ companyName: e.target.value })}
            className={FIELD_CLS}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
            Owner / Client Name
          </span>
          <input
            type="text"
            value={m.clientName ?? ""}
            onChange={(e) => setMeta({ clientName: e.target.value })}
            placeholder="e.g. National Grid Utility / Data Center Owner"
            className={FIELD_CLS}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
            Contractor Name
          </span>
          <input
            type="text"
            value={m.contractorName ?? ""}
            onChange={(e) => setMeta({ contractorName: e.target.value })}
            placeholder="e.g. Substation EPC Contractor"
            className={FIELD_CLS}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
            Substation Voltage Level
          </span>
          <input
            type="text"
            value={m.substationVoltageKv}
            onChange={(e) => setMeta({ substationVoltageKv: e.target.value })}
            placeholder="e.g. 150 kV GIS"
            className={FIELD_CLS}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
            Document No.
          </span>
          <input
            type="text"
            value={m.documentNo}
            onChange={(e) => setMeta({ documentNo: e.target.value })}
            className={`${FIELD_CLS} font-mono tabular-nums`}
          />
        </label>
        <div className="grid grid-cols-3 gap-2">
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">Code</span>
            <input
              type="text"
              value={m.projectCode}
              onChange={(e) => setMeta({ projectCode: e.target.value })}
              className={`${FIELD_CLS} font-mono tabular-nums`}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">Revision</span>
            <input
              type="text"
              value={m.revision}
              onChange={(e) => setMeta({ revision: e.target.value })}
              className={`${FIELD_CLS} font-mono tabular-nums`}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">Purpose</span>
            <select
              value={m.purpose}
              onChange={(e) => setMeta({ purpose: e.target.value as ProjectPurpose })}
              className={FIELD_CLS}
            >
              {["Preliminary", "Bid", "IFR", "IFA", "IFC"].map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">Prepared By</span>
          <input
            type="text"
            value={m.preparedBy}
            onChange={(e) => setMeta({ preparedBy: e.target.value })}
            className={FIELD_CLS}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">Checked By</span>
          <input
            type="text"
            value={m.checkedBy}
            onChange={(e) => setMeta({ checkedBy: e.target.value })}
            className={FIELD_CLS}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">Approved By</span>
          <input
            type="text"
            value={m.approvedBy}
            onChange={(e) => setMeta({ approvedBy: e.target.value })}
            className={FIELD_CLS}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">Issue Date</span>
          <input
            type="date"
            value={m.date}
            onChange={(e) => setMeta({ date: e.target.value })}
            className={`${FIELD_CLS} font-mono tabular-nums`}
          />
        </label>
      </div>

      <div className="rounded-[var(--radius-card)] border border-line bg-surface-elevated p-4">
        <span className="mb-2 block font-display text-xs font-semibold text-ink-muted">
          Optional EPC / Client Logo (PNG/SVG ≤ 500 KB — falls back to portfolio brand mark)
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept="image/png,image/svg+xml,image/jpeg"
            onChange={handleLogoUpload}
            className="font-secondary text-xs text-ink-muted file:mr-2.5 file:cursor-pointer file:rounded-[var(--radius-control)] file:border file:border-border-strong file:bg-surface file:px-3 file:py-1.5 file:font-display file:text-xs file:font-semibold file:text-ink hover:file:border-ink"
          />
          {m.companyLogoDataUrl && (
            <>
              <span className="inline-flex items-center rounded-[var(--radius-control)] border border-line bg-[#ffffff] px-2 py-1">
                <img
                  src={m.companyLogoDataUrl}
                  alt="Uploaded logo preview"
                  className="h-8 max-w-[140px] object-contain"
                />
              </span>
              <button
                type="button"
                onClick={() => setMeta({ companyLogoDataUrl: undefined })}
                className="cursor-pointer rounded-[var(--radius-control)] border border-line bg-surface px-3 py-1.5 font-display text-xs font-semibold text-ink-muted transition-colors hover:border-border-strong hover:text-ink btn-press"
              >
                Remove
              </button>
            </>
          )}
        </div>
      </div>

      <label className="block">
        <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
          I. Introduction &amp; Scope Statement (Appears in Section I of Report, PDF &amp; Excel)
        </span>
        <textarea
          rows={3}
          value={m.introductionPurpose ?? ""}
          onChange={(e) => setMeta({ introductionPurpose: e.target.value })}
          placeholder="The purpose of this document is to verify the estimate and validate the requirement of Stationary Battery Capacity (Ah)..."
          className={`${FIELD_CLS} text-xs leading-relaxed`}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
          Network System Configuration — Feeder / Bay List (one per line, mirrors Specification 230 Section B)
        </span>
        <textarea
          rows={4}
          value={(m.networkConfigItems ?? []).join("\n")}
          onChange={(e) =>
            setMeta({
              networkConfigItems: e.target.value
                .split("\n")
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          placeholder={"500/150 kV IBT Incomer Bay — 4 Bays\n150 kV Bus Coupler Bay — 1 Bay"}
          className={`${FIELD_CLS} text-xs leading-relaxed`}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
          Fault &amp; Scenario Assumption Notes
        </span>
        <textarea
          rows={3}
          value={m.scenarioNotes}
          onChange={(e) => setMeta({ scenarioNotes: e.target.value })}
          className={`${FIELD_CLS} text-xs leading-relaxed`}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block font-display text-xs font-semibold text-ink-muted">
          Reference Documents &amp; Standards (one per line)
        </span>
        <textarea
          rows={4}
          value={m.references.join("\n")}
          onChange={(e) =>
            setMeta({
              references: e.target.value
                .split("\n")
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          className={`${FIELD_CLS} font-mono text-xs`}
        />
      </label>
    </div>
  );
}
