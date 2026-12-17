import { Moon, Sun } from "lucide-react";
import { useTheme } from "./theme.js";

export default function TopBar({ children }) {
  const { dark, toggle } = useTheme();
  return (
    <header className="pl-topbar">
      <div className="pl-topbar-inner">
        <div className="pl-brand">
          <img className="pl-logo-img" src="/logo.jpg" alt="" />
          Varyant
        </div>
        <div className="pl-topbar-right">
          <button className="pl-icon-btn" onClick={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}>
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          {children}
        </div>
      </div>
    </header>
  );
}