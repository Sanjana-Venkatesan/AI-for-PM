import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";

// Centered dialog: Esc or a click on the backdrop closes it, focus moves into it and returns afterwards.
export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.focus();
    const esc = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, []);
  // Portal to <body>: an ancestor with backdrop-filter (the top bar) would otherwise trap position:fixed inside it.
  return createPortal(
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="pl-icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

export function ConfirmDelete({ title, body, busy, error, onCancel, onConfirm }) {
  return (
    <Modal title={title} onClose={busy ? () => {} : onCancel}>
      <p className="pl-hint">{body}</p>
      {error && <p className="pl-error" role="alert" style={{ marginTop: 14 }}>{error}</p>}
      <div className="modal-actions">
        <button className="pl-btn" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className="pl-btn pl-danger" onClick={onConfirm} disabled={busy}>
          {busy && <Loader2 size={15} className="pl-spin" />} Delete
        </button>
      </div>
    </Modal>
  );
}