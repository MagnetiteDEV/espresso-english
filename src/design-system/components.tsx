import type { ReactNode } from "react";

export type Pastel = "lavender" | "mint" | "pink";
export const PASTELS: Pastel[] = ["lavender", "mint", "pink"];
export const pastelAt = (i: number): Pastel => PASTELS[i % PASTELS.length]!;

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="progress-track" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Educational Persian translation block: RTL inside the English LTR UI. */
export function TranslationFa({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={`translation-fa${className ? ` ${className}` : ""}`} lang="fa" dir="rtl">{children}</p>;
}

const numberFormat = new Intl.NumberFormat("en-US");
export const formatNumber = (value: number): string => numberFormat.format(value);

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="card empty">{children}</div>;
}

export function LoadingState() {
  return <div className="card empty" role="status">Loading…</div>;
}

const PATHS: Record<string, string> = {
  home: "M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z",
  book: "M5 4h13a1 1 0 0 1 1 1v15H6a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1zm0 14a2 2 0 0 1 2-2h12",
  layers: "M12 3l9 5-9 5-9-5 9-5zm-9 9l9 5 9-5M3 16l9 5 9-5",
  zap: "M13 2L4 14h6l-1 8 9-12h-6l1-8z",
  pen: "M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1z",
  volume: "M4 10v4h3l5 4V6l-5 4H4zm12.5-2a4.5 4.5 0 0 1 0 8",
  check: "M4 12.5l5 5L20 6.5",
  bookmark: "M7 3h10v18l-5-4-5 4z",
  refresh: "M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4 3a7.5 7.5 0 0 1-1.7 1L16 21h-3l-.4-1.9a7.6 7.6 0 0 1-1.2 0L11 21H8l-1.7-2A7.5 7.5 0 0 1 4.6 18L3 17.3v-3L4.9 13a7.6 7.6 0 0 1 0-2L3 9.7v-3L4.6 6a7.5 7.5 0 0 1 1.7-1L8 3h3l.4 1.9a7.6 7.6 0 0 1 1.2 0L13 3h3l1.7 2a7.5 7.5 0 0 1 1.7 1L21 6.7v3L19.1 11a7.6 7.6 0 0 1 0 2L21 13.3v3z",
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
