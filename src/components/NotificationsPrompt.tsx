import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { useAuth } from "@/hooks/useAuth";
import { currentSubscription, isInstalled, isIos, pushSupported } from "@/lib/push-client";
import "@/components/home/front/front.css";
import "@/components/install-app.css";

const KEY = "aq.push-prompt.dismissed";

/**
 * Quiet one-time invitation to switch phone notifications on, in the shape of the thing itself: a
 * notification. Devices only receive pushes after this step, so it must be easy to find.
 */
export function NotificationsPrompt() {
  const { lang } = useLang();
  const ar = lang === "ar";
  const { user } = useAuth();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (localStorage.getItem(KEY) === "1") return;
    const iosNotInstalled = isIos() && !isInstalled();
    if (!pushSupported() && !iosNotInstalled) return;
    let alive = true;
    currentSubscription()
      .then((sub) => {
        if (!alive) return;
        const granted =
          typeof Notification !== "undefined" && Notification.permission === "granted";
        if (!sub || !granted) setShow(true);
      })
      .catch(() => setShow(true));
    return () => {
      alive = false;
    };
  }, [user]);

  if (!show) return null;

  function dismiss() {
    localStorage.setItem(KEY, "1");
    setShow(false);
  }

  return (
    <aside className="fp np" aria-label={ar ? "إشعارات الهاتف" : "Phone notifications"}>
      <div className="np-note">
        <img src="/apple-touch-icon.png" alt="" width={180} height={180} />
        <p>
          <b>{ar ? "فعّل إشعارات الهاتف" : "Turn on phone notifications"}</b>
          <span>
            {ar
              ? "لتصلك الإعلانات والفعاليات والمواد الجديدة على هذا الجهاز."
              : "Announcements, events and new material reach you like this, on this device."}
          </span>
        </p>
        <Link to="/profile" hash="notifications">
          {ar ? "تفعيل" : "Turn on"}
        </Link>
        <button
          type="button"
          onClick={dismiss}
          aria-label={ar ? "إغلاق" : "Dismiss"}
          className="ia-x"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
