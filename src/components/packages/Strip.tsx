import type { ReactNode } from "react";

/**
 * A package is a strip of medicine: every course in it has a place. A question bank is a tablet, a set of
 * recorded lectures is a capsule, and a place still to be filled is empty. The drawings are ours.
 */
export type Place = { kind: "tablet" | "capsule" | "blank"; words?: string };

export const placeOf = (kind?: string): Place["kind"] =>
  kind === "lectures" ? "capsule" : "tablet";

export function Strip({
  places,
  print,
  columns,
}: {
  places: Place[];
  /** What is printed along the edge. */
  print?: ReactNode;
  columns?: number;
}) {
  const n = places.length;
  const wide = columns ?? (n <= 5 ? n : n <= 8 ? 4 : n <= 15 ? 5 : n <= 24 ? 6 : 8);
  return (
    <div className="pk-strip" aria-hidden="true" data-few={wide <= 3 || undefined}>
      <div style={{ gridTemplateColumns: `repeat(${wide}, minmax(0, 1fr))` }}>
        {places.map((p, i) => (
          // a new key when a place is filled, so that the tablet drops into it
          <span key={`${i}-${p.kind}-${p.words ?? ""}`} data-kind={p.kind}>
            <img src={`/packs/${p.kind}.svg`} alt="" width={120} height={120} />
            {p.words && <b>{p.words}</b>}
          </span>
        ))}
      </div>
      {print && <p>{print}</p>}
    </div>
  );
}

/** The tablet or the capsule alone, beside a course's name. */
export function Pill({ kind }: { kind?: string }) {
  return (
    <img
      className="pk-pill"
      src={`/packs/${placeOf(kind)}-s.svg`}
      alt=""
      width={120}
      height={120}
    />
  );
}
