"use client";

import { Moon, Sun } from "lucide-react";
import { useWorld } from "./WorldProvider";

export function ThemeToggle({ mobile = false }: { mobile?: boolean }) {
  const { worldAMode, toggleWorldAMode } = useWorld();

  if (mobile) {
    return (
      <button
        type="button"
        onClick={toggleWorldAMode}
        aria-label={worldAMode === "light" ? "Switch to dark mode" : "Switch to light mode"}
        aria-pressed={worldAMode === "dark"}
        className="inline-flex items-center justify-center p-2 cursor-pointer rounded-[var(--radius-control)] text-ink-muted hover:text-ink hover:bg-surface-elevated btn-press"
      >
        <span className="light-only">
          <Moon size={19} strokeWidth={2.25} aria-hidden="true" />
        </span>
        <span className="dark-only">
          <Sun size={19} strokeWidth={2.25} aria-hidden="true" />
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleWorldAMode}
      aria-label={worldAMode === "light" ? "Switch to dark mode" : "Switch to light mode"}
      aria-pressed={worldAMode === "dark"}
      className="group inline-flex items-center justify-center w-8 h-8 cursor-pointer rounded-[var(--nav-radius,10px)] border border-line bg-surface/90 text-ink-muted hover:text-accent-bright hover:border-line-strong transition-all btn-press"
    >
      <span className="transition-transform duration-300 group-hover:rotate-12 group-active:scale-90 inline-flex">
        <span className="light-only">
          <Moon size={15} strokeWidth={2.25} aria-hidden="true" />
        </span>
        <span className="dark-only">
          <Sun size={15} strokeWidth={2.25} aria-hidden="true" />
        </span>
      </span>
    </button>
  );
}
