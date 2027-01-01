import { ShieldAlert } from "lucide-react";

/** The legal notice at the top of a course, of a session and of study mode, and of the lecture courses. */
export function ProtectionNotice({ className = "" }: { className?: string }) {
  return (
    <div
      role="note"
      dir="ltr"
      className={`flex items-start gap-2.5 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-pale)] px-4 py-3 text-[15px] font-medium leading-snug text-[color:var(--t-ink)] ${className}`}
    >
      <ShieldAlert size={19} className="shrink-0 text-[color:var(--t-link)]" aria-hidden="true" />
      This content is protected, and publishing it may expose you to legal liability.
    </div>
  );
}
