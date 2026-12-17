import { useEffect, useState } from "react";

// "light" | "dark" | null (follow the system). The choice is saved in the browser and applied to <html data-theme>.
// index.html runs the same lookup before first paint, so there is no flash of the wrong theme.
const KEY = "pl-theme";
const read = () => { try { const v = localStorage.getItem(KEY); return v === "light" || v === "dark" ? v : null; } catch { return null; } };
const systemDark = () => !!window.matchMedia?.("(prefers-color-scheme: dark)").matches;
const apply = (pref) => {
  const dark = pref ? pref === "dark" : systemDark();
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
};

export function useTheme() {
  const [pref, setPref] = useState(read);
  useEffect(() => {
    apply(pref);
    if (pref) return;
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const on = () => apply(null);
    mq?.addEventListener("change", on);
    return () => mq?.removeEventListener("change", on);
  }, [pref]);
  const dark = pref ? pref === "dark" : systemDark();
  const toggle = () => {
    const next = dark ? "light" : "dark";
    try { localStorage.setItem(KEY, next); } catch { /* private mode: still works for this visit */ }
    setPref(next);
  };
  return { dark, toggle };
}