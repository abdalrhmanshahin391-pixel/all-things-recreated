import { useState } from "react";
import { ArrowRight, Check, ExternalLink, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Tools } from "@/components/committee/parts";
import { useLang } from "@/components/LanguageProvider";
import {
  type CommitteeRecruitmentSettings,
  updateCommitteeRecruitmentSettings,
} from "@/lib/committee-recruitment.functions";

/**
 * Public announcement card rendered when committee members are hidden (recruitment mode).
 */
export function CommitteeRecruitmentCard({ settings }: { settings: CommitteeRecruitmentSettings }) {
  const { lang } = useLang();
  const ar = lang === "ar";

  const title = ar
    ? settings.titleAr || "سنختار أعضاء اللجنة قريباً"
    : settings.titleEn || "We will choose the team members soon";
  const subtitle = ar
    ? settings.subtitleAr ||
      "باب التقديم للانضمام إلى فريق لجنة الطب والجراحة مفتوح الآن. إذا كنت ترغب في المساهمة في تنظيم المكتبة والمصادر الطبية ومساعدة زملائك، يمكنك التقديم الآن."
    : settings.subtitleEn ||
      "Applications to join لجنة الطب والجراحة are now open. If you want to contribute to the medical study library and help fellow students, apply now.";

  const rawUrl = settings.applyLink?.trim();
  let applyUrl = rawUrl || "/support";
  if (rawUrl && !/^https?:\/\//i.test(rawUrl) && !rawUrl.startsWith("/")) {
    applyUrl = `https://${rawUrl}`;
  }
  const isExternal = /^https?:\/\//i.test(applyUrl);

  const Arrow = isExternal ? ExternalLink : ArrowRight;
  return (
    <section className="cm-join" aria-labelledby="cm-join-title">
      <h2 id="cm-join-title">{title}</h2>
      <p>{subtitle}</p>
      <a
        href={applyUrl}
        target={isExternal ? "_blank" : undefined}
        rel={isExternal ? "noopener noreferrer" : undefined}
        className="fp-btn"
      >
        {ar ? "قدّم الآن للانضمام للفريق" : "Apply to join the team"}
        <Arrow size={18} strokeWidth={2.4} aria-hidden="true" />
      </a>
      <p className="cm-small">
        {ar
          ? "سيتم اختيار وإعلان أعضاء اللجنة المعتمدين قريباً فور اكتمال فترة التقديم والمراجعة."
          : "The selected committee members will be announced once the review period is complete."}
      </p>
    </section>
  );
}

/**
 * Admin management toolbar for toggling committee visibility and editing the apply link.
 */
export function CommitteeVisibilityAdminToolbar({
  settings,
  onUpdated,
}: {
  settings: CommitteeRecruitmentSettings;
  onUpdated: (newSettings: CommitteeRecruitmentSettings) => void;
}) {
  const { lang } = useLang();
  const ar = lang === "ar";
  const [linkInput, setLinkInput] = useState(settings.applyLink || "");
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);

  async function handleToggle(visible: boolean) {
    setToggling(true);
    try {
      const res = await updateCommitteeRecruitmentSettings({
        data: { teamVisible: visible },
      });
      if (res?.settings) {
        onUpdated(res.settings);
        toast.success(
          visible
            ? ar
              ? "تم إظهار أعضاء اللجنة للجميع بنجاح"
              : "Committee members are now visible to everyone"
            : ar
              ? "تم تفعيل وضع اختيار الأعضاء (الأعضاء مخفيون)"
              : "Selection mode active (Members hidden from visitors)",
        );
      }
    } catch (err: any) {
      toast.error(err.message || (ar ? "فشل تحديث الحالة" : "Failed to update visibility"));
    } finally {
      setToggling(false);
    }
  }

  async function handleSaveLink() {
    setSaving(true);
    try {
      const res = await updateCommitteeRecruitmentSettings({
        data: { applyLink: linkInput.trim() },
      });
      if (res?.settings) {
        onUpdated(res.settings);
        toast.success(ar ? "تم حفظ رابط التقديم بنجاح" : "Application link saved successfully");
      }
    } catch (err: any) {
      toast.error(err.message || (ar ? "فشل حفظ الرابط" : "Failed to save link"));
    } finally {
      setSaving(false);
    }
  }

  const shown = settings.teamVisible;
  return (
    <Tools>
      <span className="cm-tag" data-color={shown ? "mint" : "amber"}>
        {shown ? (ar ? "ظاهر للجميع" : "Team visible") : ar ? "وضع الاختيار (مخفي)" : "Team hidden"}
      </span>
      <button
        type="button"
        disabled={toggling}
        onClick={() => handleToggle(!shown)}
        className="cm-btn"
      >
        {toggling ? (
          <Loader2 size={17} className="animate-spin" aria-hidden="true" />
        ) : shown ? (
          <EyeOff size={17} aria-hidden="true" />
        ) : (
          <Eye size={17} aria-hidden="true" />
        )}
        {shown
          ? ar
            ? "إخفاء الأعضاء (تفعيل وضع التقديم)"
            : "Hide members"
          : ar
            ? "إظهار الأعضاء للجميع (تشغيل)"
            : "Show members"}
      </button>
      <p>
        {ar
          ? "عند الإيقاف يظهر للطلاب إعلان (سنختار الأعضاء قريباً) مع رابط التقديم."
          : "While the team is hidden, visitors see that members will be chosen soon, with the apply link."}
      </p>
      <div className="cm-apply">
        <label htmlFor="cm-apply-link">
          {ar ? "رابط التقديم على عضوية اللجنة" : "Application link (Google Form or custom URL)"}
        </label>
        <div className="cm-row cm-row-fit">
          <input
            id="cm-apply-link"
            type="url"
            dir="ltr"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder="https://forms.gle/... or /support"
            className="cm-input"
          />
          <button
            type="button"
            disabled={saving || linkInput.trim() === (settings.applyLink || "").trim()}
            onClick={handleSaveLink}
            className="cm-btn"
          >
            {saving ? (
              <Loader2 size={17} className="animate-spin" aria-hidden="true" />
            ) : (
              <Check size={17} aria-hidden="true" />
            )}
            {ar ? "حفظ الرابط" : "Save link"}
          </button>
        </div>
        <p className="cm-small">
          {settings.applyLink ? (
            <>
              {ar ? "الرابط الحالي:" : "Current link:"}{" "}
              <a href={settings.applyLink} target="_blank" rel="noopener noreferrer">
                {settings.applyLink}
              </a>
            </>
          ) : ar ? (
            "إذا لم تضع رابطاً، سيتم توجيه الطلاب تلقائياً إلى صفحة الدعم."
          ) : (
            "Left empty, the button leads to the Support page."
          )}
        </p>
      </div>
    </Tools>
  );
}
