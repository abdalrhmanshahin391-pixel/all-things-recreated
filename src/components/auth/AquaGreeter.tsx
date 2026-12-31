import { useEffect, useRef } from "react";
import { BOX } from "@/components/aqua-girl/box";
import type { Greeter, Mood } from "@/components/auth/greeter";

/**
 * Seconds she waves when she arrives, and seconds in which any pose has settled. The second ends before
 * her first blink (1.4 s), or she would be held with her eyes shut where nothing moves.
 */
const HELLO = 2.4;
const SETTLED = 1.25;

/**
 * The water girl beside the form. Her place is kept from the first paint and her drawing is fetched
 * after it. She moves only while she is on the screen, and changes pose without moving for anyone who
 * asked for less motion.
 */
export function AquaGreeter({ mood, look }: { mood: Mood; look: number }) {
  const art = useRef<SVGSVGElement>(null);
  const now = useRef({ mood, look });
  const tell = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    now.current = { mood, look };
    tell.current?.();
  }, [mood, look]);

  useEffect(() => {
    let gone = false;
    let request = 0;
    let watch: IntersectionObserver | undefined;
    const svg = art.current;
    if (!svg) return;

    function start(
      svg: SVGSVGElement,
      make: (thick?: number) => Greeter,
      paint: (layers: ReturnType<Greeter["picture"]>) => void,
    ) {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const scale = (svg.clientHeight || 160) / BOX[3];
      const girl = make(Math.min(1.45, Math.max(1, 0.44 / scale)));
      let clock = 0;
      const pass = () => {
        const { mood, look } = now.current;
        girl.look(look);
        girl.mood(mood === "hello" && (calm || clock > HELLO) ? "wait" : mood);
      };
      if (calm) {
        const still = () => {
          pass();
          for (let s = 0; s < SETTLED; s += 0.1) girl.step(0.1);
          paint(girl.picture());
        };
        tell.current = still;
        still();
        return;
      }
      let last = 0;
      let cost = 3;
      const tick = (at: number) => {
        request = requestAnimationFrame(tick);
        const step = last ? at - last : 0;
        // a slow device draws half the pictures at the same speed: the form comes first
        if (last && step < (cost > 7 ? 30 : 12)) return;
        last = at;
        clock += Math.min(step, 100) / 1000;
        const begun = performance.now();
        pass();
        girl.step(step / 1000);
        paint(girl.picture(Math.floor(clock * 6) % 5, Math.min(1, clock / 0.9)));
        cost += (performance.now() - begun - cost) * 0.08;
      };
      watch = new IntersectionObserver((entries) => {
        cancelAnimationFrame(request);
        last = 0;
        if (entries[entries.length - 1].isIntersecting) request = requestAnimationFrame(tick);
      });
      watch.observe(svg);
    }

    // if her drawing can't be fetched, the page is as it was without her
    void Promise.all([
      import("@/components/auth/greeter"),
      import("@/components/aqua-girl/play"),
    ]).then(
      ([{ greeter }, { painter }]) => {
        if (!gone) start(svg, greeter, painter(svg));
      },
      () => undefined,
    );
    return () => {
      gone = true;
      tell.current = undefined;
      cancelAnimationFrame(request);
      watch?.disconnect();
      svg.replaceChildren();
    };
  }, []);

  return (
    <svg
      ref={art}
      className="au-girl"
      viewBox={BOX.join(" ")}
      aria-hidden="true"
      focusable="false"
    />
  );
}
