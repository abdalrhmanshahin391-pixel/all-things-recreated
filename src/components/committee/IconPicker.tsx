import { ICON_KEYS, iconOf } from "@/lib/committee-meta";

export function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="cm-pick-icon">
      {ICON_KEYS.map((k) => {
        const I = iconOf(k);
        return (
          <button
            key={k}
            type="button"
            onClick={() => onChange(k)}
            aria-label={k}
            aria-pressed={value === k}
            title={k}
          >
            <I size={18} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
