import { useEffect, useState, type MouseEvent } from "react";
import { Check, LampDesk, Library } from "lucide-react";
import {
  switchCommitteeVersion,
  useCommitteeVersion,
  type CommitteeVersion,
} from "@/lib/committee-version";

const SEEN_KEY = "aqua-summaries-cloud-seen";

const SIDES = [
  {
    id: "university" as const,
    icon: Library,
    title: "University resources",
    short: "University",
    text: "Official books, lectures and files",
  },
  {
    id: "aqua" as const,
    icon: LampDesk,
    title: "AQUA summaries",
    short: "AQUA",
    text: "High-yield summaries by the AQUA team",
  },
];

/**
 * The switch between the university resources and the AQUA summaries. The two are one library, by day
 * and by night, and the switch looks the same on both. `hero` says what each side holds, for the page
 * of the years; the other pages have the short one. "New" goes away once AQUA has been opened.
 */
export function VersionSwitch({ variant = "pill" }: { variant?: "pill" | "hero" }) {
  const { version } = useCommitteeVersion();
  const [fresh, setFresh] = useState(false);
  const hero = variant === "hero";

  useEffect(() => {
    try {
      setFresh(localStorage.getItem(SEEN_KEY) !== "1");
    } catch {
      setFresh(false);
    }
  }, []);

  const go = (next: CommitteeVersion, e: MouseEvent<HTMLElement>) => {
    if (next === "aqua") {
      setFresh(false);
      try {
        localStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* private mode: the mark just shows again next visit */
      }
    }
    if (next === version) return;
    const r = e.currentTarget.getBoundingClientRect();
    switchCommitteeVersion(next, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  };

  return (
    <div
      className={hero ? "cm-sides" : "cm-switch"}
      role="tablist"
      aria-label={hero ? "Choose a section" : "Committee version"}
    >
      {SIDES.map(({ id, icon: Icon, title, short, text }) => {
        const on = version === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={on}
            aria-label={title}
            onClick={(e) => go(id, e)}
          >
            <Icon size={hero ? 26 : 18} strokeWidth={1.9} aria-hidden="true" />
            <span>
              <b>
                {hero ? title : short}
                {id === "aqua" && fresh && !on && <em>New</em>}
              </b>
              {hero && <small>{text}</small>}
            </span>
            {hero && on && <Check size={20} strokeWidth={2.6} aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}
