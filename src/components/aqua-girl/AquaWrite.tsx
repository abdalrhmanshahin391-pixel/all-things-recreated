// A title written on the page by the water girl (write.ts has its strokes). Its place is kept from
// the first paint and she is fetched after it; she starts when it is on the screen, and the words stay.
// Goes inside the title itself: the words are there for a screen reader and for search either way.
import { useEffect, useRef, useState } from "react";
import { WRITE_BOX } from "./box.ts";

export function AquaWrite({
  title,
  text,
  className,
}: {
  title: keyof typeof WRITE_BOX;
  text: string;
  className?: string;
}) {
  const art = useRef<SVGSVGElement>(null);
  const [plain, setPlain] = useState(false);
  useEffect(() => {
    const svg = art.current;
    if (!svg) return;
    let gone = false;
    let stop: (() => void) | undefined;
    const begin = () =>
      Promise.all([import("./play.ts"), import("./write.ts")]).then(
        ([{ play }, { TITLES }]) => {
          if (!gone) stop = play(svg, { film: { ...TITLES[title], tall: WRITE_BOX[title][3] } });
        },
        () => !gone && setPlain(true), // she can't be fetched: the title is plain words
      );
    // not before half of it is in view, so nobody misses her first letters
    const watch = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        watch.disconnect();
        void begin();
      },
      { threshold: 0.5 },
    );
    watch.observe(svg);
    return () => {
      gone = true;
      watch.disconnect();
      stop?.();
    };
  }, [title]);
  if (plain) return text;
  return (
    <>
      <span className="sr-only">{text}</span>
      <svg
        ref={art}
        className={className}
        viewBox={WRITE_BOX[title].join(" ")}
        aria-hidden="true"
        focusable="false"
      />
    </>
  );
}
