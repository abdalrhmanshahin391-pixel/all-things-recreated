import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Share, SquarePlus, X } from "lucide-react";
import "@/components/home/front/front.css";
import "@/components/install-app.css";

type BIPEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "aqb-install-dismissed";

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as any).standalone === true
  );
}

function isIos() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && "ontouchend" in document);
}

/**
 * Tracks whether the app can be installed and how.
 * - "prompt": Chrome/Edge gave us a real install prompt (one tap).
 * - "ios": Safari on iPhone/iPad — manual Share > Add to Home Screen.
 * - null: already installed, or the browser has no install path.
 */
export function useInstallApp() {
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [installed, setInstalled] = useState(true); // assume hidden until mounted
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    setIos(isIos());
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BIPEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const mode: "prompt" | "ios" | null = installed ? null : deferred ? "prompt" : ios ? "ios" : null;

  async function install() {
    if (!deferred) return false;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    setDeferred(null);
    return choice.outcome === "accepted";
  }

  return { mode, install };
}

/**
 * The way onto the Home Screen of an iPhone or an iPad: the screen itself, with the icon arriving, and
 * the taps that put it there. It is drawn at the end of the page, not inside the account menu that opens
 * it; data-account-menu keeps that menu from closing (and taking this with it) at the first touch.
 */
function IosSheet({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const pad = Math.min(window.innerWidth, window.innerHeight) >= 600;

  return createPortal(
    <div
      className="ia-over"
      data-account-menu
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={box}
        className="fp ia"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ia-title"
        tabIndex={-1}
      >
        <button type="button" className="ia-x" onClick={onClose} aria-label="Close">
          <X size={22} aria-hidden="true" />
        </button>
        <div className="ia-shelf" aria-hidden="true">
          <div className="ia-screen" data-pad={pad || undefined}>
            {Array.from({ length: pad ? 8 : 5 }, (_, i) => (
              <i key={i} />
            ))}
            <span>
              <img src="/apple-touch-icon.png" alt="" width={180} height={180} />
              AquaQBank
            </span>
          </div>
        </div>
        <div className="ia-in">
          <h2 id="ia-title">AquaQBank on your Home{"\u00a0"}Screen.</h2>
          <p>
            It opens full screen, like an app. Notifications on iPhone and iPad work only from
            there.
          </p>
          <ol>
            <li>
              <span>
                Tap <b>Share</b> in Safari
                <small>If you don't see it, it is behind the three dots.</small>
              </span>
              <Share size={24} aria-hidden="true" />
            </li>
            <li>
              <span>
                Choose <b>Add to Home Screen</b>
              </span>
              <SquarePlus size={24} aria-hidden="true" />
            </li>
            <li>
              <span>
                Tap <b>Add</b>
              </span>
            </li>
          </ol>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Small "Install app" button, safe to place anywhere. Renders nothing when unavailable. */
export function InstallAppButton({ className }: { className?: string }) {
  const { mode, install } = useInstallApp();
  const [sheet, setSheet] = useState(false);
  if (!mode) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => (mode === "ios" ? setSheet(true) : install())}
        className={
          className ??
          "w-full flex items-center gap-3 px-4 py-2.5 text-sm text-foreground hover:bg-muted transition-colors"
        }
      >
        <Download size={16} aria-hidden="true" />
        Install app
      </button>
      {sheet && <IosSheet onClose={() => setSheet(false)} />}
    </>
  );
}

/** Dismissible bottom banner for mobile visitors on the home page. */
export function InstallAppBanner() {
  const { mode, install } = useInstallApp();
  const [dismissed, setDismissed] = useState(true);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  function close() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  if (!mode || dismissed) return null;

  return (
    <>
      <div className="fp ia-banner sm:hidden">
        <img src="/apple-touch-icon.png" alt="" width={180} height={180} />
        <p>
          <b>AquaQBank on your phone</b>
          <span>Opens full screen, like an app.</span>
        </p>
        <button type="button" onClick={() => (mode === "ios" ? setSheet(true) : install())}>
          Add
        </button>
        <button type="button" onClick={close} aria-label="Dismiss" className="ia-x">
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {sheet && <IosSheet onClose={() => setSheet(false)} />}
    </>
  );
}
