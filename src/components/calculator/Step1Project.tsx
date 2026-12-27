import type { BatteryProject, ProjectPurpose } from "@/lib/engine/types";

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
      <div className="border-b border-line pb-3">
        <h2 className="text-lg font-bold text-ink">
          <span className="sec-num">1</span>Project &amp; EPC Document Control Title Block
        </h2>
        <p className="mt-1 text-xs text-ink-muted">
          Populates the header across Page 3 Web Output, Excel Tab 01 Cover, and A4 PDF Dossier.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-ink-muted">Project Name *</span>
          <input
            type="text"
            value={m.projectName}
            onChange={(e) => setMeta({ projectName: e.target.value })}
            className="eng-input"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-muted">Company / Engineer Brand (Consultant)</span>
          <input
            type="text"
            value={m.companyName}
            onChange={(e) => setMeta({ companyName: e.target.value })}
            className="eng-input"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-muted">Owner / Client Name</span>
          <input
            type="text"
            value={m.clientName ?? ""}
            onChange={(e) => setMeta({ clientName: e.target.value })}
            placeholder="e.g. National Grid Utility / Data Center Owner"
            className="eng-input"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-muted">Contractor Name</span>
          <input
            type="text"
            value={m.contractorName ?? ""}
            onChange={(e) => setMeta({ contractorName: e.target.value })}
            placeholder="e.g. Substation EPC Contractor"
            className="eng-input"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-muted">Substation Voltage Level</span>
          <input
            type="text"
            value={m.substationVoltageKv}
            onChange={(e) => setMeta({ substationVoltageKv: e.target.value })}
            placeholder="e.g. 150 kV GIS"
            className="eng-input"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-muted">Document No.</span>
          <input
            type="text"
            value={m.documentNo}
            onChange={(e) => setMeta({ documentNo: e.target.value })}
            className="eng-input font-mono"
          />
        </label>
        <div className="grid grid-cols-3 gap-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">Code</span>
            <input
              type="text"
              value={m.projectCode}
              onChange={(e) => setMeta({ projectCode: e.target.value })}
              className="eng-input font-mono"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">Revision</span>
            <input
              type="text"
              value={m.revision}
              onChange={(e) => setMeta({ revision: e.target.value })}
              className="eng-input font-mono"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">Purpose</span>
            <select
              value={m.purpose}
              onChange={(e) => setMeta({ purpose: e.target.value as ProjectPurpose })}
              className="eng-input"
            >
              {["Preliminary", "Bid", "IFR", "IFA", "IFC"].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-muted">Prepared By</span>
          <input
            type="text"
            value={m.preparedBy}
            onChange={(e) => setMeta({ preparedBy: e.target.value })}
            className="eng-input"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-muted">Checked By</span>
          <input
            type="text"
            value={m.checkedBy}
            onChange={(e) => setMeta({ checkedBy: e.target.value })}
            className="eng-input"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-muted">Approved By</span>
          <input
            type="text"
            value={m.approvedBy}
            onChange={(e) => setMeta({ approvedBy: e.target.value })}
            className="eng-input"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-muted">Issue Date</span>
          <input
            type="date"
            value={m.date}
            onChange={(e) => setMeta({ date: e.target.value })}
            className="eng-input font-mono"
          />
        </label>
      </div>

      <div className="rounded-(--radius-card) border border-line bg-surface-elevated p-4">
        <span className="mb-2 block text-xs font-semibold text-ink-muted">
          Optional EPC / Client Logo (PNG/SVG ≤ 500 KB — falls back to portfolio brand mark)
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept="image/png,image/svg+xml,image/jpeg"
            onChange={handleLogoUpload}
            className="text-xs text-ink-muted file:mr-2.5 file:cursor-pointer file:rounded-[4px] file:border file:border-line-strong file:bg-surface file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-ink hover:file:bg-surface-elevated"
          />
          {m.companyLogoDataUrl && (
            <>
              <img src={m.companyLogoDataUrl} alt="Uploaded logo preview" className="h-9 max-w-[140px] object-contain" />
              <button
                type="button"
                onClick={() => setMeta({ companyLogoDataUrl: undefined })}
                className="cursor-pointer rounded-[4px] border border-line-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink-muted"
              >
                Remove
              </button>
            </>
          )}
        </div>
      </div>

      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-ink-muted">
          I. Introduction &amp; Scope Statement (Appears in Section I of Report, PDF &amp; Excel)
        </span>
        <textarea
          rows={3}
          value={m.introductionPurpose ?? ""}
          onChange={(e) => setMeta({ introductionPurpose: e.target.value })}
          placeholder="The purpose of this document is to verify the estimate and validate the requirement of Stationary Battery Capacity (Ah)..."
          className="eng-input text-xs leading-relaxed"
        />
      </label>

      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-ink-muted">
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
          placeholder="500/150 kV IBT Incomer Bay — 4 Bays&#10;150 kV Bus Coupler Bay — 1 Bay"
          className="eng-input text-xs leading-relaxed"
        />
      </label>

      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-ink-muted">Fault &amp; Scenario Assumption Notes</span>
        <textarea
          rows={3}
          value={m.scenarioNotes}
          onChange={(e) => setMeta({ scenarioNotes: e.target.value })}
          className="eng-input text-xs leading-relaxed"
        />
      </label>

      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-ink-muted">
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
          className="eng-input font-mono text-xs"
        />
      </label>
    </div>
  );
}
