// AquaQBank's water girl, live. Our own drawing, worked out in code (film.ts): no pictures, no video
// and no library. Give her a height; her width follows. She draws herself in, plays only while she is
// on the screen, and stands still for anyone who asked their device for less motion.
import { useEffect, useRef } from "react";
import { BOX, TALL_SHARE } from "./film.ts";
import { type HairKind } from "./hair.ts";
import { play } from "./play.ts";

/** `height` is hers, from her shoes to the drop on her crown, in pixels. */
export function AquaGirl({
  height = 150,
  hair,
  className,
}: {
  height?: number;
  hair?: HairKind;
  className?: string;
}) {
  const art = useRef<SVGSVGElement>(null);
  useEffect(() => (art.current ? play(art.current, hair) : undefined), [hair]);
  const tall = height / TALL_SHARE;
  return (
    <svg
      ref={art}
      className={className}
      viewBox={BOX.join(" ")}
      width={(tall * BOX[2]) / BOX[3]}
      height={tall}
      style={{ overflow: "visible", display: "block" }}
      aria-hidden="true"
      focusable="false"
    />
  );
}
