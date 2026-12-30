import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { showcaseUrl, type ShowcaseKey } from "@/lib/showcase-media";
import { useLang } from "@/components/LanguageProvider";

/**
 * A recorded clip of the real site. It downloads only when it is nearly on screen, plays silently
 * while it is on screen, and can be paused. Its first frame stands in until then, and stays if the
 * browser won't play it (Low Power Mode on an iPhone, data saver, less motion).
 */
export function Recording({ name, label }: { name: ShowcaseKey; label: string }) {
  const { lang } = useLang();
  const ar = lang === "ar";
  const ref = useRef<HTMLVideoElement>(null);
  // the stored copy is cached for a year; the file shipped with the site is the fallback
  const [src, setSrc] = useState(() => showcaseUrl(name));
  const [near, setNear] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  /** What the visitor wants, whatever the scroll does. */
  const [wanted, setWanted] = useState(true);

  useEffect(() => {
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (saver?.saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setWanted(false);
    }
    const v = ref.current;
    if (!v) return;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      setOnScreen(true);
      return;
    }
    const ahead = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        ahead.disconnect();
        setNear(true);
      },
      { rootMargin: "400px 0px" },
    );
    const here = new IntersectionObserver(([entry]) => setOnScreen(!!entry?.isIntersecting));
    ahead.observe(v);
    here.observe(v);
    return () => {
      ahead.disconnect();
      here.disconnect();
    };
  }, []);

  useEffect(() => {
    const v = ref.current;
    if (!v || !near) return;
    // React sets `muted` only when it creates the element, not when it takes over the server's.
    v.muted = true;
    if (!wanted || !onScreen) {
      v.pause();
      return;
    }
    v.play().catch((error: unknown) => {
      // A new file or a pause while it was starting is not a refusal.
      if (error instanceof DOMException && error.name === "NotAllowedError") setWanted(false);
    });
  }, [near, onScreen, wanted, src]);

  return (
    <div className="aq-rec">
      <video
        ref={ref}
        src={near ? src : undefined}
        poster={`/showcase/${name}-poster.jpg`}
        onError={() => {
          if (near) setSrc((s) => (s.startsWith("/") ? s : `/showcase/${name}.webm`));
        }}
        width={1280}
        height={720}
        muted
        loop
        playsInline
        preload="none"
        aria-label={label}
      />
      <button
        type="button"
        className="aq-rec-toggle"
        onClick={() => setWanted((w) => !w)}
        aria-label={
          wanted
            ? ar
              ? "إيقاف الفيديو"
              : "Pause the video"
            : ar
              ? "تشغيل الفيديو"
              : "Play the video"
        }
      >
        {wanted ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
      </button>
    </div>
  );
}
