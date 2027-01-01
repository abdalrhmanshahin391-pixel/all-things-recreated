// The water girl juggling the years of study (juggle.ts). Her place is kept from the first paint and she
// is fetched after it; she plays only while she is on the screen.
import { useEffect, useRef } from "react";
import { JUGGLE_BOX } from "./box.ts";

/** `lit` is the year whose ball stands out just now. The stylesheet of the page sets her size. */
export function AquaJuggle({
  numbers,
  lit,
  className,
}: {
  numbers: number[];
  lit: number | null;
  className?: string;
}) {
  const art = useRef<SVGSVGElement>(null);
  const now = useRef(lit);
  useEffect(() => {
    now.current = lit;
  }, [lit]);
  const key = numbers.join();
  useEffect(() => {
    let gone = false;
    let stop: (() => void) | undefined;
    // if she can't be fetched, the years are there without her
    void Promise.all([import("./play.ts"), import("./juggle.ts")]).then(
      ([{ play }, { juggler, STILL }]) => {
        if (!gone && art.current)
          stop = play(art.current, {
            film: {
              make: juggler(key.split(",").map(Number), () => now.current),
              tall: JUGGLE_BOX[3],
              still: STILL,
            },
          });
      },
      () => undefined,
    );
    return () => {
      gone = true;
      stop?.();
    };
  }, [key]);
  return (
    <svg
      ref={art}
      className={className}
      viewBox={JUGGLE_BOX.join(" ")}
      aria-hidden="true"
      focusable="false"
    />
  );
}
