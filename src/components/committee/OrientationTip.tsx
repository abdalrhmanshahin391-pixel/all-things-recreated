import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Smartphone } from "lucide-react";
import "@/components/home/front/front.css";
import "@/components/committee/committee.css";

const DISMISS_KEY = "ysmu-orientation-tip-dismissed";
const DISMISS_MS = 30 * 24 * 60 * 60 * 1000;
const MQ = "(max-width: 1023px) and (orientation: portrait)";

export function OrientationTip() {
  const [dismissed, setDismissed] = useState(true);
  const [portrait, setPortrait] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const raw = localStorage.getItem(DISMISS_KEY);
      if (raw) {
        const at = Number(raw);
        if (!isNaN(at) && Date.now() - at < DISMISS_MS) return;
      }
    } catch {}
    setDismissed(false);
  }, []);

  useEffect(() => {
    const mql = window.matchMedia(MQ);
    const onChange = () => setPortrait(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
  };

  if (!mounted || dismissed || !portrait) return null;

  // The pages read well upright too, so this is a line at the foot of the screen and not a wall.
  return createPortal(
    <div className="fp cm cm-tip" role="status">
      <Smartphone size={22} strokeWidth={1.9} aria-hidden="true" />
      <p>Rotate your phone for a better view</p>
      <button onClick={dismiss} type="button">
        Got it
      </button>
    </div>,
    document.body,
  );
}
