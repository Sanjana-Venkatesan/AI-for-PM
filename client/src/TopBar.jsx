import { Users } from "lucide-react";

export default function TopBar({ children }) {
  return (
    <header className="pl-topbar">
      <div className="pl-topbar-inner">
        <div className="pl-brand">
          <span className="pl-logo">
            <Users size={16} />
          </span>
          Persona Lab
        </div>
        <div className="pl-topbar-right">{children}</div>
      </div>
    </header>
  );
}
