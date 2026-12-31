import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useLang } from "@/components/LanguageProvider";
import { sendPushSelfTest } from "@/lib/push.functions";
import {
  currentSubscription,
  disablePush,
  enablePush,
  isInstalled,
  isIos,
  myDeviceCount,
  pushSupported,
} from "@/lib/push-client";
import "@/components/study/room/profile.css";

function reasonText(reason: string | undefined, ar: boolean): string {
  const r = reason ?? "";
  if (r === "denied")
    return ar
      ? "الإذن محظور. افتح إعدادات المتصفح لهذا الموقع واسمح بالإشعارات ثم أعد المحاولة."
      : "Permission is blocked. Allow notifications for this site in your browser settings, then try again.";
  if (r === "dismissed")
    return ar ? "تم إغلاق نافذة الإذن دون سماح." : "The permission prompt was dismissed.";
  if (r === "ios-install")
    return ar
      ? "على الآيفون/الآيباد: أضف الموقع إلى الشاشة الرئيسية ثم افتحه من الأيقونة وفعّل من هناك."
      : "On iPhone/iPad: add the site to your Home Screen, open it from that icon, then enable here.";
  if (r === "not-configured")
    return ar
      ? "مفاتيح الإشعارات غير مهيأة على الخادم."
      : "Notification keys are not configured on the server.";
  if (r === "signed-out") return ar ? "سجّل الدخول أولاً." : "Please sign in first.";
  if (r === "unsupported")
    return ar ? "هذا المتصفح لا يدعم الإشعارات." : "This browser does not support notifications.";
  if (r.startsWith("sw-failed"))
    return (
      (ar ? "تعذر تشغيل خدمة الإشعارات: " : "The notification service could not start: ") +
      r.slice(10)
    );
  if (r.startsWith("subscribe-failed"))
    return (ar ? "رفض المتصفح الاشتراك: " : "The browser refused the subscription: ") + r.slice(17);
  return r || (ar ? "تعذر التفعيل" : "Could not enable notifications");
}

/** Profile switch that turns phone notifications on or off for this device. */
export function PushToggle() {
  const { lang } = useLang();
  const ar = lang === "ar";
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [ready, setReady] = useState(false);
  const [supported, setSupported] = useState(true);
  const [iosHint, setIosHint] = useState(false);
  const [devices, setDevices] = useState(0);

  const refresh = useCallback(async () => {
    const sub = await currentSubscription().catch(() => null);
    setOn(!!sub);
    setDevices(await myDeviceCount().catch(() => 0));
  }, []);

  useEffect(() => {
    setSupported(pushSupported());
    setIosHint(isIos() && !isInstalled());
    refresh().finally(() => setReady(true));
  }, [refresh]);

  async function toggle() {
    setBusy(true);
    try {
      if (on) {
        await disablePush();
        setOn(false);
        await refresh();
        toast.success(
          ar ? "تم إيقاف الإشعارات على هذا الجهاز" : "Notifications turned off on this device",
        );
      } else {
        const res = await enablePush(lang);
        if (res.ok) {
          await refresh();
          toast.success(ar ? "تم تفعيل الإشعارات على هذا الجهاز" : "This device is now registered");
        } else {
          toast.error(reasonText(res.reason, ar), { duration: 8000 });
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setTesting(true);
    try {
      const res = await sendPushSelfTest({ data: { lang } });
      if (res.sent > 0)
        toast.success(
          ar
            ? `تم الإرسال إلى ${res.sent} جهاز`
            : `Test sent to ${res.sent} device${res.sent === 1 ? "" : "s"}`,
        );
      else if (res.devices === 0)
        toast.error(
          ar ? "لا يوجد جهاز مسجل بعد." : "No registered device yet — turn notifications on first.",
        );
      else toast.error(ar ? "فشل الإرسال إلى أجهزتك." : "Delivery to your devices failed.");
    } catch (e: any) {
      toast.error(e?.message ?? (ar ? "تعذر الإرسال" : "Could not send the test"));
    } finally {
      setTesting(false);
    }
  }

  if (!ready) return null;

  if (!supported && iosHint) {
    return (
      <div className="pf-push">
        <div>
          <b>{ar ? "الإشعارات على الآيفون والآيباد" : "Notifications on iPhone and iPad"}</b>
          <ol className="pf-ios">
            <li>{ar ? "افتح الموقع في Safari." : "Open the site in Safari."}</li>
            <li>
              {ar
                ? "اضغط زر المشاركة (المربع مع السهم)."
                : "Tap the Share button, the square with an arrow."}
            </li>
            <li>{ar ? "اختر «إضافة إلى الشاشة الرئيسية»." : "Choose “Add to Home Screen”."}</li>
            <li>
              {ar
                ? "أغلق Safari وافتح AquaQBank من الأيقونة الجديدة."
                : "Close Safari and open AquaQBank from the new icon."}
            </li>
            <li>
              {ar
                ? "ارجع إلى هذه الصفحة وشغّل الإشعارات."
                : "Come back to this page and turn notifications on."}
            </li>
          </ol>
        </div>
      </div>
    );
  }

  if (!supported) {
    return (
      <p className="pf-text">
        {ar ? "هذا المتصفح لا يدعم الإشعارات." : "This browser does not support notifications."}
      </p>
    );
  }

  return (
    <>
      <div className="pf-push">
        <div id="pf-push-label">
          <b>{ar ? "إشعارات الهاتف" : "Phone notifications"}</b>
          <small>
            {ar
              ? "استقبل تنبيهات الإعلانات والفعاليات على هذا الجهاز."
              : "Announcements and events, on this device."}
          </small>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby="pf-push-label"
          className="pf-switch"
          onClick={toggle}
          disabled={busy}
        />
      </div>
      <p className="pf-small">
        {on
          ? ar
            ? "هذا الجهاز مسجّل."
            : "This device is registered."
          : ar
            ? "هذا الجهاز غير مسجّل."
            : "This device is not registered."}{" "}
        {ar
          ? `أجهزتك المسجّلة: ${devices}.`
          : `${devices} registered ${devices === 1 ? "device" : "devices"} on your account.`}
      </p>
      {devices > 0 && (
        <button type="button" className="sr-link" onClick={test} disabled={testing}>
          {testing ? (ar ? "لحظة" : "Sending") : ar ? "إرسال تجربة" : "Send a test"}
        </button>
      )}
      {iosHint && (
        <p className="pf-small">
          {ar
            ? "على الآيفون والآيباد يجب فتح التطبيق من أيقونة الشاشة الرئيسية حتى تعمل الإشعارات."
            : "On iPhone and iPad, open the app from its Home Screen icon for notifications to work."}
        </p>
      )}
    </>
  );
}
