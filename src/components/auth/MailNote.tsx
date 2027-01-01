import { useEffect, useId, useRef, type ReactNode } from "react";
import { MailCheck } from "lucide-react";
import { useSay } from "@/components/auth/copy";

/** "Look in your email": the pop-up after a new account, a forgotten password, and a sign-in too early. */
export function MailNote({
  title,
  before,
  email,
  children,
  action,
  onClose,
}: {
  title: string;
  /** What was sent, said before the address. */
  before: string;
  email: string;
  children: ReactNode;
  /** The button. */
  action: ReactNode;
  /** The Escape key, or the back button of an Android phone. */
  onClose: () => void;
}) {
  const say = useSay();
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = box.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog
      ref={box}
      className="au-mail"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <span className="au-mail-icon">
        <MailCheck size={30} strokeWidth={2} aria-hidden="true" />
      </span>
      <h2 id={id}>{title}</h2>
      <p className="au-text">
        {before} <b dir="ltr">{email}</b>
      </p>
      <p className="au-text">{children}</p>
      {action}
      <p className="au-small">{say("Not there? Look in your spam or junk folder.")}</p>
    </dialog>
  );
}
