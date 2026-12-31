import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import "@/components/home/front/front.css";
import "@/components/committee/committee.css";

export function CommitteeDialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div className="cm-over" onClick={onClose}>
      <div
        className="fp cm cm-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cm-dialog-top">
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="cm-icon">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="cm-dialog-in">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** `group`: the field is a row of buttons, which a <label> would name wrongly. */
export function Field({
  label,
  group,
  children,
}: {
  label: string;
  group?: boolean;
  children: ReactNode;
}) {
  if (group)
    return (
      <div className="cm-field" role="group" aria-label={label}>
        <span>{label}</span>
        {children}
      </div>
    );
  return (
    <label className="cm-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export const inputCls = "cm-input";

export const primaryBtn = "fp-btn cm-save";

/** The look is all in the class; kept because every form of the committee passes it. */
export const primaryBtnStyle: CSSProperties = {};
