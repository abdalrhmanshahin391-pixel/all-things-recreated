// AquaQBank's water girl, live. Our own drawing, worked out in code (film.ts): no pictures, no video
// and no library. Her place is kept from the first paint and she is fetched after it. She draws herself
// in, plays only while she is on the screen, and stands still for anyone who asked for less motion.
import { useEffect, useRef } from "react";
import { BOX, TALL_SHARE } from "./box.ts";
import type { Pose } from "./poses.ts";

/**
 * `height` is hers in pixels, from her shoes to the drop over her head; the stylesheet may set the
 * height of the <svg> instead (width: auto). `from` is the second of her round she starts from, `still`
 * a second she stands still in: 1.35 waves, 5.4 thinks, 8.2 jumps at the tick, 0 stands. `pose` is one
 * of the still pictures of poses.ts instead.
 */
export function AquaGirl({
  height = 150,
  from,
  still,
  pose,
  className,
}: {
  height?: number;
  from?: number;
  still?: number;
  pose?: Pose;
  className?: string;
}) {
  const art = useRef<SVGSVGElement>(null);
  useEffect(() => {
    let gone = false;
    let stop: (() => void) | undefined;
    // if the drawing can't be fetched, the page is as it was without her
    void Promise.all([import("./play.ts"), pose && import("./poses.ts")]).then(
      ([{ play }, poses]) => {
        if (gone || !art.current) return;
        const film = poses && pose && { make: poses.posed(pose), tall: BOX[3], still: 0 };
        stop = play(art.current, film ? { film, still: 0 } : { from, still });
      },
      () => undefined,
    );
    return () => {
      gone = true;
      stop?.();
    };
  }, [from, still, pose]);
  const tall = height / TALL_SHARE;
  return (
    <svg
      ref={art}
      className={className}
      viewBox={BOX.join(" ")}
      width={Math.round((tall * BOX[2]) / BOX[3])}
      height={Math.round(tall)}
      style={{ overflow: "visible" }}
      aria-hidden="true"
      focusable="false"
    />
  );
}
