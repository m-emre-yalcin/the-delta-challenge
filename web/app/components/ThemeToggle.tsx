"use client";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);

  function toggle() {
    const t = dark ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    try { localStorage.theme = t; } catch {} // storage can be blocked; theme still switches for this visit
    setDark(!dark);
  }

  return (
    <button onClick={toggle} aria-label={`Switch to ${dark ? "light" : "dark"} theme`} title="Toggle theme"
      className="rounded-md border border-line px-2 py-0.5 text-muted hover:text-fg">{dark ? "☀" : "☾"}</button>
  );
}
