import { Link } from "@tanstack/react-router";
import { Star } from "lucide-react";
import type { ReactNode } from "react";
import { ICONS, type HubTile } from "@/lib/admin-hub-defaults";
import "@/components/admin/cabinet.css";

/** What the jars on the counter are filled with, one after the other. */
const FILLS = ["#2b6df0", "#cfdefb", "#3c5561", "#9dbdff", "#dcdde1", "#1d4596"];

export type CabinetGroup = { id: string; name: string; tiles: HubTile[] };

type Shared = {
  nameOf: (t: HubTile) => string;
  /** Only an admin may move a tool to the counter. */
  onStar?: ((t: HubTile) => void) | undefined;
};

function ToolLink({
  tile,
  className,
  children,
}: {
  tile: HubTile;
  className: string;
  children: ReactNode;
}) {
  return tile.external ? (
    <a href={tile.to} target="_blank" rel="noreferrer" className={className}>
      {children}
    </a>
  ) : (
    <Link to={tile.to as never} className={className}>
      {children}
    </Link>
  );
}

function StarButton({ on, name, onClick }: { on: boolean; name: string; onClick: () => void }) {
  const words = on ? `Put ${name} back in its drawer` : `Keep ${name} on the counter`;
  return (
    <button
      type="button"
      className="cb-star"
      aria-pressed={on}
      aria-label={words}
      title={words}
      onClick={onClick}
    >
      <Star size={17} aria-hidden="true" />
    </button>
  );
}

/** The favourite tools: jars that stand on top of the cabinet, within reach. */
export function Counter({ tiles, nameOf, onStar }: Shared & { tiles: HubTile[] }) {
  if (tiles.length === 0) {
    if (!onStar) return null;
    return (
      <p className="cb-empty">
        <Star size={17} aria-hidden="true" />
        Tap the star on a drawer and its tool stands here, within reach.
      </p>
    );
  }
  return (
    <ul className="cb-jars" aria-label="Favourite tools">
      {tiles.map((t, i) => {
        const Icon = ICONS[t.icon] ?? Star;
        return (
          <li
            key={t.id}
            className="cb-jar"
            data-shape={i % 3}
            style={{ "--fill": FILLS[i % FILLS.length] } as React.CSSProperties}
          >
            <ToolLink tile={t} className="cb-jar-link">
              <span className="cb-lid" aria-hidden="true" />
              <span className="cb-glass">
                <span className="cb-label">
                  <Icon size={18} aria-hidden="true" />
                  <span>{nameOf(t)}</span>
                </span>
              </span>
            </ToolLink>
            {onStar && <StarButton on name={nameOf(t)} onClick={() => onStar(t)} />}
          </li>
        );
      })}
    </ul>
  );
}

/** Plain fronts that finish the last row, however many drawers the screen puts in one. */
function Blanks({ after }: { after: number }) {
  const missing = (columns: number) => (columns - (after % columns)) % columns;
  return [0, 1, 2, 3].map((i) => (
    <li
      key={`blank-${i}`}
      className="cb-blank"
      aria-hidden="true"
      data-at={[2, 3, 4, 5].filter((c) => i < missing(c)).join(" ")}
    />
  ));
}

/** Every other tool: a drawer with its name on the front. One with something waiting stands open. */
export function Cabinet({
  groups,
  waiting,
  isStarred,
  nameOf,
  onStar,
}: Shared & {
  groups: CabinetGroup[];
  waiting: Record<string, number>;
  isStarred: (t: HubTile) => boolean;
}) {
  return (
    <div className="cb" data-night>
      <div className="cb-top" aria-hidden="true" />
      {groups.map((g) => (
        <section key={g.id} className="cb-row" aria-labelledby={`cb-${g.id}`}>
          <h2 id={`cb-${g.id}`}>{g.name}</h2>
          <ul className="cb-drawers">
            {g.tiles.map((t) => {
              const Icon = ICONS[t.icon] ?? Star;
              const count = waiting[t.to] ?? 0;
              return (
                <li key={t.id} className="cb-drawer" data-open={count > 0 || undefined}>
                  <span className="cb-inside" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  {count > 0 && <span className="cb-slip">{count} open</span>}
                  <div className="cb-front">
                    <ToolLink tile={t} className="cb-front-link">
                      <span className="cb-label">
                        <Icon size={18} aria-hidden="true" />
                        <span>{nameOf(t)}</span>
                      </span>
                      <span className="cb-knob" aria-hidden="true" />
                    </ToolLink>
                    {onStar && (
                      <StarButton on={isStarred(t)} name={nameOf(t)} onClick={() => onStar(t)} />
                    )}
                  </div>
                </li>
              );
            })}
            <Blanks after={g.tiles.length} />
          </ul>
        </section>
      ))}
    </div>
  );
}
