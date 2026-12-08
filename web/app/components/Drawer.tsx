"use client";
import { useEffect } from "react";

// Slide-over shell shared by the person and member drawers: backdrop click / Esc / ✕ close it.
export function Drawer({ open, label, onClose, children }: { open: boolean; label: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      <div onClick={onClose} className={`fixed inset-0 bg-black/10 transition-opacity ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} />
      <aside role="dialog" aria-modal="true" aria-label={label} aria-hidden={!open}
        className={`fixed inset-y-0 right-0 z-10 w-full max-w-md overflow-y-auto border-l border-line bg-bg p-6 transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}>
        <button onClick={onClose} aria-label="Close" className="float-right rounded-md border border-line px-2 text-muted hover:text-fg">✕</button>
        {children}
      </aside>
    </>
  );
}

export const H3 = ({ children }: { children: React.ReactNode }) => <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">{children}</h3>;
