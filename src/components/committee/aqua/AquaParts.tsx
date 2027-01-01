import type { ReactNode } from "react";

/*
 * Building blocks of the AQUA version: the library at night, where what the team has opened has its
 * light on. The colours are the night half of committee.css.
 */

/** The light switch the committee has on every card: on means open for students. */
export function OpenToggle({
  open,
  busy,
  onToggle,
}: {
  open: boolean;
  busy?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={open}
      disabled={busy}
      title={
        open
          ? "Open for students. Press to close it (coming soon)."
          : "Closed (coming soon). Press to open it for students."
      }
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle();
      }}
      className="cm-light"
    >
      <i aria-hidden="true" />
      {open ? "Open" : "Closed"}
    </button>
  );
}

/**
 * One card of the night (a year, a semester, a module or a subject).
 * Students cannot enter a closed card; the committee can, and gets the light switch.
 */
export function AquaCard({
  open,
  canManage,
  onToggle,
  toggling,
  link,
  children,
}: {
  open: boolean;
  /** may go in while it is closed, and has the switch */
  canManage: boolean;
  onToggle: () => void;
  toggling?: boolean;
  /** wraps the face in a link or a button */
  link: (face: ReactNode) => ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="cm-aqua" data-managed={canManage || undefined}>
      {open || canManage ? (
        link(children)
      ) : (
        <div className="cm-shut" title="Coming soon" aria-disabled="true">
          {children}
        </div>
      )}
      {canManage && <OpenToggle open={open} busy={toggling} onToggle={onToggle} />}
    </div>
  );
}

/** Shown to the committee when the database update has not been applied yet. */
export function AquaSetupNotice({ migration }: { migration: string }) {
  return (
    <p className="cm-tag cm-banner" data-color="amber">
      <span>
        <b>AQUA version setup:</b> the database update is not applied yet, so everything shows as
        coming soon and opening items will not save. Ask Lovable to apply the migration{" "}
        <code>{migration}</code>.
      </span>
    </p>
  );
}
