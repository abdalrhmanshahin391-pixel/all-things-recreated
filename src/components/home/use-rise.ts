import { useEffect, useRef, useState } from "react";

/**
 * "idle": shown as it is (server render, no JavaScript, less motion, or already on screen).
 * "wait": below the screen, so its entrance can play when it is reached.
 * "in": reached, the entrance plays once.
 */
export type RiseState = "idle" | "wait" | "in";

/** Plays a section's entrance once, when it is scrolled to. Without JavaScript nothing is hidden. */
export function useRise<T extends Element>() {
  const ref = useRef<T>(null);
  const [state, setState] = useState<RiseState>("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.85) return;
    setState("wait");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        setState("in");
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return { ref, state };
}
