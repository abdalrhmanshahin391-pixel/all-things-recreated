import { useEffect, useRef } from "react";
import "@/components/auth/auth.css";
import "@/components/auth/drawing.css";
import "@/components/summary/plate.css";

/**
 * A drawing that draws itself once, line by line, as on the sign-in screens: the timing is in the file
 * and the movements are in drawing.css. `pace` slows the pen (0.2 takes about twenty seconds). Until the
 * file is there, without scripts, and for anyone who asked for less motion, it is an ordinary picture.
 */
export function LivePlate({ file, alt, pace = 1 }: { file: string; alt: string; pace?: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const art = box.current;
    if (!art || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let gone = false;
    fetch(file)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(file))))
      .then(
        (text) => {
          if (gone) return;
          const svg = new DOMParser().parseFromString(text, "image/svg+xml").documentElement;
          art.replaceChildren(document.importNode(svg, true));
          if (pace !== 1)
            for (const a of art.getAnimations?.({ subtree: true }) ?? [])
              a.updatePlaybackRate(pace);
        },
        () => undefined, // the picture stays
      );
    return () => {
      gone = true;
      art.replaceChildren();
    };
  }, [file, pace]);
  return (
    <div className="sm-live" role="img" aria-label={alt}>
      <img src={file} alt="" width={640} height={560} />
      <div ref={box} className="au-art" />
    </div>
  );
}
