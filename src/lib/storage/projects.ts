import { openDB, type DBSchema } from "idb";
import { createGis150SampleProject } from "@/lib/engine/presets";
import { BatteryProjectSchema } from "@/lib/engine/schema";
import type { BatteryProject } from "@/lib/engine/types";

interface BatteryDbSchema extends DBSchema {
  projects: {
    key: string;
    value: BatteryProject;
    indexes: { "by-updated": string };
  };
}

const DB_NAME = "mafr-dc-battery-db";
const DB_VERSION = 1;
const STORE_NAME = "projects";
const LS_FALLBACK_KEY = "mafr-dc-battery-projects-v1";
const LAST_PROJECT_KEY = "mafr-dc-battery-last-id";

let pendingDbWrite: Promise<unknown> = Promise.resolve();

function hasIndexedDb(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

async function getDb() {
  return openDB<BatteryDbSchema>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("by-updated", "updatedAt");
      }
    },
  });
}

function readLocalFallback(): BatteryProject[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function writeLocalFallback(list: BatteryProject[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function setLastProjectId(id: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_PROJECT_KEY, id);
  } catch {
    // Ignore
  }
}

export function getLastProjectId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(LAST_PROJECT_KEY);
  } catch {
    return null;
  }
}

export async function listProjects(): Promise<BatteryProject[]> {
  await pendingDbWrite.catch(() => {});
  if (!hasIndexedDb()) {
    return readLocalFallback().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  try {
    const db = await getDb();
    const all = await db.getAll(STORE_NAME);
    return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return readLocalFallback().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

export async function getProject(id: string): Promise<BatteryProject | null> {
  await pendingDbWrite.catch(() => {});
  if (!hasIndexedDb()) {
    return readLocalFallback().find((p) => p.id === id) ?? null;
  }
  try {
    const db = await getDb();
    return (await db.get(STORE_NAME, id)) ?? readLocalFallback().find((p) => p.id === id) ?? null;
  } catch {
    return readLocalFallback().find((p) => p.id === id) ?? null;
  }
}

export async function saveProject(project: BatteryProject): Promise<BatteryProject> {
  const updated: BatteryProject = {
    ...project,
    updatedAt: new Date().toISOString(),
  };
  setLastProjectId(updated.id);

  // Also mirror into localStorage fallback so quick recovery works
  const fb = readLocalFallback().filter((p) => p.id !== updated.id);
  fb.unshift(updated);
  writeLocalFallback(fb);

  if (hasIndexedDb()) {
    const writePromise = pendingDbWrite
      .catch(() => {})
      .then(async () => {
        const db = await getDb();
        await db.put(STORE_NAME, updated);
      })
      .catch(() => {
        // Fallback already persisted
      });
    pendingDbWrite = writePromise;
    await writePromise;
  }
  return updated;
}

export async function deleteProject(id: string): Promise<void> {
  writeLocalFallback(readLocalFallback().filter((p) => p.id !== id));
  if (hasIndexedDb()) {
    const writePromise = pendingDbWrite
      .catch(() => {})
      .then(async () => {
        const db = await getDb();
        await db.delete(STORE_NAME, id);
      })
      .catch(() => {
        // Ignore
      });
    pendingDbWrite = writePromise;
    await writePromise;
  }
}

export async function duplicateProject(id: string): Promise<BatteryProject | null> {
  const existing = await getProject(id);
  if (!existing) return null;
  const copy: BatteryProject = structuredClone(existing);
  copy.id = `proj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  copy.meta.projectName = `${existing.meta.projectName} (Copy)`;
  copy.updatedAt = new Date().toISOString();
  return saveProject(copy);
}

export async function ensureInitialSampleExists(): Promise<BatteryProject[]> {
  const list = await listProjects();
  if (list.length > 0) return list;
  const sample = createGis150SampleProject("gis-150kv-sample");
  await saveProject(sample);
  return [sample];
}

export function exportProjectJson(project: BatteryProject): void {
  const safeName = (project.meta.documentNo || project.meta.projectCode || "battery-project")
    .replace(/[^a-zA-Z0-9_-]/g, "_");
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeName}_${project.meta.revision.replace(/\s+/g, "")}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedProjectJson(rawText: string): { ok: true; project: BatteryProject } | { ok: false; error: string } {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (err) {
    return { ok: false, error: `Invalid JSON syntax: ${err instanceof Error ? err.message : String(err)}` };
  }
  const res = BatteryProjectSchema.safeParse(parsedJson);
  if (!res.success) {
    const first = res.error.issues[0];
    return {
      ok: false,
      error: `Schema validation failed at "${first?.path.join(".") || "root"}": ${first?.message || "Invalid field"}`,
    };
  }
  const imported: BatteryProject = {
    ...res.data,
    id: `imp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    meta: {
      ...res.data.meta,
      projectName: res.data.meta.projectName.endsWith("(Imported)")
        ? res.data.meta.projectName
        : `${res.data.meta.projectName} (Imported)`,
    },
    updatedAt: new Date().toISOString(),
  };
  return { ok: true, project: imported };
}
