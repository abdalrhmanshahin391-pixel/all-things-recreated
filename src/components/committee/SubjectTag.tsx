import type { ColorKey } from "@/lib/committee-meta";

export const TAG_COLOR_KEYS: ColorKey[] = [
  "amber",
  "rose",
  "teal",
  "indigo",
  "mint",
  "violet",
  "sky",
  "orange",
];

export function SubjectTag({ label, color }: { label?: string | null; color?: string | null }) {
  const text = (label ?? "").trim();
  if (!text) return null;
  return (
    <span className="cm-tag" data-color={color ?? "amber"} title={text}>
      {text}
    </span>
  );
}

/** Pick one of the colours, shown as the tag will look. */
export function TagColors({
  text,
  value,
  onChange,
}: {
  text: string;
  value: string | null | undefined;
  onChange: (color: ColorKey) => void;
}) {
  return (
    <div className="cm-colors">
      {TAG_COLOR_KEYS.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(c)}
          aria-label={c}
          aria-pressed={value === c}
          className="cm-tag"
          data-color={c}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
