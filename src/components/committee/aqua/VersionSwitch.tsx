import type { MouseEvent } from "react";
import { LampDesk, Library } from "lucide-react";
import {
  switchCommitteeVersion,
  useCommitteeVersion,
  type CommitteeVersion,
} from "@/lib/committee-version";

const SIDES = {
  aqua: { icon: LampDesk, title: "AQUA summaries", short: "AQUA" },
  university: { icon: Library, title: "University resources", short: "University" },
};

/** Goes to a side of the library, from the point that was pressed. */
const go = (next: CommitteeVersion, e: MouseEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  switchCommitteeVersion(next, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
};

/** On the page of the years: one small button to the side that is not open. */
export function OtherSide({ to }: { to: CommitteeVersion }) {
  const { icon: Icon, title, short } = SIDES[to];
  return (
    <button type="button" className="cm-btn" aria-label={title} onClick={(e) => go(to, e)}>
      <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
      <span className="cm-wide">{title}</span>
      <span className="cm-narrow">{short}</span>
    </button>
  );
}

/** Inside a year: the switch between the AQUA summaries and the university resources. */
export function VersionSwitch() {
  const { version } = useCommitteeVersion();
  return (
    <div className="cm-switch" role="tablist" aria-label="Committee version">
      {(["aqua", "university"] as const).map((id) => {
        const { icon: Icon, title, short } = SIDES[id];
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={version === id}
            aria-label={title}
            onClick={(e) => go(id, e)}
          >
            <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
            <span>
              <b>{short}</b>
            </span>
          </button>
        );
      })}
    </div>
  );
}
