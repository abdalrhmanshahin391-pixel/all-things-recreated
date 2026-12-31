import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { Field, inputCls } from "@/components/committee/Dialog";
import { TagColors } from "@/components/committee/SubjectTag";

export const CLOSED_STYLES = [
  { key: "ribbon", label: "Ribbon" },
  { key: "dimmed", label: "Dimmed" },
  { key: "bold", label: "Bold overlay" },
] as const;

export type ClosedInfo = {
  is_closed?: boolean | null;
  closed_note?: string | null;
  closed_color?: string | null;
  closed_style?: string | null;
};

export const CLOSED_SELECT = "is_closed, closed_note, closed_color, closed_style";

const noteOf = (info: ClosedInfo) => (info.closed_note ?? "").trim() || "Coming soon";

/** Wraps a card: greys it out, blocks pointer events and shows the reason. */
export function ClosedWrap({
  info,
  canManage,
  children,
}: {
  info: ClosedInfo;
  canManage: boolean;
  children: ReactNode;
}) {
  if (!info.is_closed) return <>{children}</>;
  const note = noteOf(info);
  return (
    <div
      className="cm-closed"
      data-look={info.closed_style ?? "ribbon"}
      data-locked={!canManage || undefined}
      title={note}
    >
      <div className="cm-closed-in" aria-disabled={!canManage} inert={!canManage}>
        {children}
      </div>
      <span className="cm-tag cm-closed-tag" data-color={info.closed_color ?? "amber"}>
        <Lock size={13} strokeWidth={2.4} aria-hidden="true" /> {note}
        {canManage && <small>Closed for students</small>}
      </span>
    </div>
  );
}

/** Banner shown to managers when they open a closed area. */
export function ClosedBanner({ info }: { info: ClosedInfo }) {
  if (!info.is_closed) return null;
  return (
    <p className="cm-tag cm-banner" data-color={info.closed_color ?? "amber"}>
      <Lock size={16} strokeWidth={2.2} aria-hidden="true" /> This section is closed for students:{" "}
      {noteOf(info)}
    </p>
  );
}

/** Reusable admin form fields for the closed state. */
export function ClosedFields({
  value,
  onChange,
}: {
  value: Required<ClosedInfo>;
  onChange: (v: Required<ClosedInfo>) => void;
}) {
  const on = !!value.is_closed;
  return (
    <div className="cm-box">
      <label className="cm-check">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => onChange({ ...value, is_closed: e.target.checked })}
        />
        Close this section (students can&apos;t open it)
      </label>

      {on && (
        <div className="cm-stack">
          <Field label="Message shown to students">
            <input
              className={inputCls}
              maxLength={60}
              placeholder="e.g. Coming soon"
              value={value.closed_note ?? ""}
              onChange={(e) => onChange({ ...value, closed_note: e.target.value })}
            />
          </Field>
          <Field group label="Colour">
            <TagColors
              text={(value.closed_note ?? "").trim() || "Closed"}
              value={value.closed_color}
              onChange={(c) => onChange({ ...value, closed_color: c })}
            />
          </Field>
          <Field label="Style">
            <select
              className={inputCls}
              value={value.closed_style ?? "ribbon"}
              onChange={(e) => onChange({ ...value, closed_style: e.target.value })}
            >
              {CLOSED_STYLES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}
    </div>
  );
}

export function closedDefaults(x?: ClosedInfo | null): Required<ClosedInfo> {
  return {
    is_closed: !!x?.is_closed,
    closed_note: x?.closed_note ?? "Coming soon",
    closed_color: x?.closed_color ?? "amber",
    closed_style: x?.closed_style ?? "ribbon",
  };
}

export function closedPayload(v: Required<ClosedInfo>) {
  return {
    is_closed: !!v.is_closed,
    closed_note: (v.closed_note ?? "").trim() || null,
    closed_color: v.closed_color ?? "amber",
    closed_style: v.closed_style ?? "ribbon",
  };
}
