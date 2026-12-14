import { useState } from "react";

/**
 * useState persisted to sessionStorage, so filters survive navigating to a
 * detail page and back within the same tab/app session (not across restarts).
 */
export function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(key);
      return raw === null ? initial : (JSON.parse(raw) as T) ?? initial;
    } catch {
      return initial;
    }
  });
  const set = (v: T) => {
    setValue(v);
    try {
      sessionStorage.setItem(key, JSON.stringify(v));
    } catch {
      // Session persistence is best-effort.
    }
  };
  return [value, set] as const;
}
