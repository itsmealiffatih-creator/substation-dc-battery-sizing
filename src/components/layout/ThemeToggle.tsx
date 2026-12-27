"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect } from "react";

export function ThemeToggle() {
  useEffect(() => {
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    const followSystem = () => {
      if (document.documentElement.dataset.modeSource === "system") {
        document.documentElement.dataset.mode = preference.matches ? "dark" : "light";
      }
    };
    const syncTabs = (event: StorageEvent) => {
      if (event.storageArea !== localStorage || (event.key !== "alif_v3_mode" && event.key !== null)) return;
      const root = document.documentElement;
      if (event.newValue === "light" || event.newValue === "dark") {
        root.dataset.mode = event.newValue;
        root.dataset.modeSource = "saved";
      } else {
        root.dataset.modeSource = "system";
        followSystem();
      }
    };
    followSystem();
    preference.addEventListener("change", followSystem);
    window.addEventListener("storage", syncTabs);
    return () => {
      preference.removeEventListener("change", followSystem);
      window.removeEventListener("storage", syncTabs);
    };
  }, []);

  function toggle() {
    const root = document.documentElement;
    root.dataset.mode = root.dataset.mode === "dark" ? "light" : "dark";
    root.dataset.modeSource = "saved";
    try {
      localStorage.setItem("alif_v3_mode", root.dataset.mode);
    } catch {
      // Keep the selection for this page when storage is unavailable.
    }
  }

  return (
    <button type="button" onClick={toggle} className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded border border-line-strong text-ink hover:bg-surface-elevated">
      <span className="light-only"><Moon size={16} aria-hidden="true" /><span className="sr-only">Switch to dark mode</span></span>
      <span className="dark-only"><Sun size={16} aria-hidden="true" /><span className="sr-only">Switch to light mode</span></span>
    </button>
  );
}
