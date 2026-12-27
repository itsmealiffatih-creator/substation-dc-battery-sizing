"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type WorldId = "a";
export type ThemeMode = "light" | "dark";

interface WorldContextValue {
  world: WorldId;
  worldAMode: ThemeMode;
  isDarkPage: boolean;
  setWorld: (w: WorldId) => void;
  toggleWorldAMode: () => void;
  cmdOpen: boolean;
  setCmdOpen: (open: boolean) => void;
}

const WorldContext = createContext<WorldContextValue | null>(null);

export function WorldProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>("light");
  const [hydrated, setHydrated] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    let initial: ThemeMode = "light";
    try {
      const stored = window.localStorage.getItem("alif_v3_mode");
      if (stored === "light" || stored === "dark") {
        initial = stored;
      } else if (document.documentElement.dataset.mode === "dark") {
        initial = "dark";
      }
    } catch {
      if (document.documentElement.dataset.mode === "dark") {
        initial = "dark";
      }
    }
    setMode(initial);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.dataset.world = "a";
    root.dataset.mode = mode;
  }, [mode, hydrated]);

  // Cross-tab synchronization for alif_v3_mode
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== "alif_v3_mode" && e.key !== null) return;
      if (e.newValue === "light" || e.newValue === "dark") {
        setMode(e.newValue);
      } else if (e.newValue === null) {
        setMode("light");
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setWorld = useCallback((_next: WorldId) => {
    // Single committed live portfolio design system (data-world="a")
  }, []);

  const toggleWorldAMode = useCallback(() => {
    setMode((prev) => {
      const next: ThemeMode = prev === "light" ? "dark" : "light";
      document.documentElement.dataset.world = "a";
      document.documentElement.dataset.mode = next;
      try {
        window.localStorage.setItem("alif_v3_mode", next);
      } catch {
        // Keep in-memory selection if storage is unavailable
      }
      return next;
    });
  }, []);

  // Global keyboard shortcut: Ctrl/Cmd+K for command palette
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <WorldContext.Provider
      value={{
        world: "a",
        worldAMode: mode,
        isDarkPage: mode === "dark",
        setWorld,
        toggleWorldAMode,
        cmdOpen,
        setCmdOpen,
      }}
    >
      {children}
    </WorldContext.Provider>
  );
}

export function useWorld() {
  const ctx = useContext(WorldContext);
  if (!ctx) throw new Error("useWorld must be used within WorldProvider");
  return ctx;
}
