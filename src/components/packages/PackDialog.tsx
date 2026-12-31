import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { PACKAGES } from "@/components/packages/copy";

/** The window of one package. Escape, the cross or a press beside it closes it. */
export function PackDialog({
  title,
  text,
  onClose,
  strip,
  children,
  foot,
}: {
  title: string;
  text: string;
  onClose: () => void;
  /** Stays in sight while the rest is scrolled. */
  strip?: ReactNode;
  children: ReactNode;
  foot: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <div className="pk-over" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={box}
        className="fp pk pk-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pk-dialog"
        tabIndex={-1}
      >
        <header>
          <div>
            <h2 id="pk-dialog">{title}</h2>
            <p>{text}</p>
          </div>
          <button type="button" className="pk-x" onClick={onClose} aria-label={PACKAGES.close}>
            <X size={22} aria-hidden="true" />
          </button>
        </header>
        {strip}
        <div className="pk-dialog-in">{children}</div>
        <footer>{foot}</footer>
      </div>
    </div>,
    document.body,
  );
}
