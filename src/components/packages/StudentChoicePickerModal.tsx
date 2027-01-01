import { useMemo, useState } from "react";
import { ArrowRight, Check, Search } from "lucide-react";
import type { PackageWithCourses } from "@/lib/packages.functions";
import { capitalizeFirst } from "@/lib/text";
import { CHOICE as c, PACKAGES, money } from "@/components/packages/copy";
import { PackDialog } from "@/components/packages/PackDialog";
import { Pill, Strip, placeOf, type Place } from "@/components/packages/Strip";

interface StudentChoicePickerModalProps {
  pkg: PackageWithCourses;
  onConfirm: (selectedCourseIds: string[]) => void;
  onClose: () => void;
  loading?: boolean;
}

/** An empty strip, and the courses to fill it with. */
export function StudentChoicePickerModal({
  pkg,
  onConfirm,
  onClose,
  loading = false,
}: StudentChoicePickerModalProps) {
  const needed = pkg.choice_count || 3;
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState("");

  const eligibleCourses = pkg.courses;

  const filtered = useMemo(() => {
    if (!query.trim()) return eligibleCourses;
    const q = query.trim().toLowerCase();
    return eligibleCourses.filter(
      (x) => x.title.toLowerCase().includes(q) || String(x.year).includes(q),
    );
  }, [eligibleCourses, query]);

  function toggle(id: string) {
    if (selected.includes(id)) {
      setSelected((cur) => cur.filter((x) => x !== id));
    } else {
      if (selected.length >= needed) return;
      setSelected((cur) => [...cur, id]);
    }
  }

  const isComplete = selected.length === needed;
  const places: Place[] = Array.from({ length: needed }, (_, i) => {
    const course = eligibleCourses.find((x) => x.id === selected[i]);
    return { kind: course ? placeOf(course.kind) : "blank" };
  });

  return (
    <PackDialog
      title={pkg.name}
      text={c.text(needed)}
      onClose={onClose}
      strip={<Strip places={places} columns={Math.min(needed, 6)} />}
      foot={
        <>
          <p role="status">{isComplete ? c.ready : c.left(needed - selected.length)}</p>
          <button
            type="button"
            className="fp-btn"
            disabled={!isComplete || loading}
            onClick={() => onConfirm(selected)}
          >
            {loading ? PACKAGES.opening : c.pay(money(pkg.price, pkg.currency))}
            {!loading && <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />}
          </button>
        </>
      }
    >
      {eligibleCourses.length > 7 && (
        <label className="pk-find">
          <Search size={20} aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={c.find}
            aria-label={c.find}
          />
        </label>
      )}
      {filtered.length === 0 ? (
        <p className="pk-none">{c.none}</p>
      ) : (
        <ul className="pk-pick">
          {filtered.map((x) => {
            const isChecked = selected.includes(x.id);
            return (
              <li key={x.id}>
                <button
                  type="button"
                  aria-pressed={isChecked}
                  onClick={() => toggle(x.id)}
                  disabled={!isChecked && isCompleteFor(selected, needed)}
                >
                  <Pill kind={x.kind} />
                  <span>
                    <b>{capitalizeFirst(x.title)}</b>
                    <small>
                      {[
                        PACKAGES.year(x.year),
                        x.kind === "lectures"
                          ? PACKAGES.lectures
                          : PACKAGES.questions(x.questions_count_mid + x.questions_count_final),
                        x.note,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </small>
                  </span>
                  <i>{isChecked && <Check size={17} strokeWidth={3} aria-hidden="true" />}</i>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </PackDialog>
  );
}

const isCompleteFor = (selected: string[], needed: number) => selected.length >= needed;
