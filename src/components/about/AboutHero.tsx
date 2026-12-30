import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Check, X, Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { SiteWordmark } from "@/components/brand/SiteWordmark";
import {
  getAboutHeroSettings,
  updateAboutHeroSettings,
  DEFAULT_ABOUT_SETTINGS,
  type AboutHeroSettings,
} from "@/lib/about-settings.functions";

export function AboutHero({ ar, canManage }: { ar: boolean; canManage: boolean }) {
  const qc = useQueryClient();
  const updateFn = useServerFn(updateAboutHeroSettings);

  const { data: serverSettings } = useQuery({
    queryKey: ["about-hero-settings"],
    queryFn: () => getAboutHeroSettings(),
    staleTime: 10 * 1000,
  });

  const [localSettings, setLocalSettings] = useState<AboutHeroSettings | null>(null);
  const settings: AboutHeroSettings = localSettings || serverSettings || DEFAULT_ABOUT_SETTINGS;
  const loaded = Boolean(localSettings || serverSettings);

  const [isEditing, setIsEditing] = useState(false);
  const [formEn, setFormEn] = useState(settings.sentenceEn);
  const [formAr, setFormAr] = useState(settings.sentenceAr);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (serverSettings) {
      setFormEn(serverSettings.sentenceEn);
      setFormAr(serverSettings.sentenceAr);
    }
  }, [serverSettings]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateFn({
        data: {
          sentenceEn: formEn.trim(),
          sentenceAr: formAr.trim(),
        },
      });
      if (res.ok && res.settings) {
        setLocalSettings(res.settings);
      }
      await qc.invalidateQueries({ queryKey: ["about-hero-settings"] });
      toast.success(ar ? "تم حفظ الجملة بنجاح ✨" : "Sentence updated successfully ✨");
      setIsEditing(false);
    } catch (err: any) {
      toast.error(err?.message || (ar ? "فشل حفظ الجملة" : "Failed to save sentence"));
    } finally {
      setSaving(false);
    }
  }

  const currentSentence = ar
    ? (settings.sentenceAr || settings.sentenceEn)
    : (settings.sentenceEn || settings.sentenceAr);

  return (
    <header className="relative text-center">
      {/* Luminous ambient background aura */}
      <span
        aria-hidden
        className="pointer-events-none absolute -top-16 start-1/2 h-72 w-[34rem] md:h-96 md:w-[52rem] -translate-x-1/2 rounded-full blur-3xl opacity-60"
        style={{
          background: "radial-gradient(closest-side, color-mix(in oklab, var(--gold) 22%, transparent) 0%, transparent 100%)",
        }}
      />

      <div className="relative mx-auto max-w-4xl flex flex-col items-center justify-center px-4">
        {/* The logo, large */}
        <div className="hidden md:block">
          <SiteWordmark size={72} />
        </div>
        <div className="hidden sm:block md:hidden">
          <SiteWordmark size={56} />
        </div>
        <div className="sm:hidden">
          <SiteWordmark size={42} />
        </div>

        {/* The Sentence Underneath */}
        <span
          aria-hidden
          className="mt-8 block h-px w-28 bg-gradient-to-r from-transparent via-[color:var(--gold)] to-transparent"
        />
        {!isEditing ? (
          <div className="mt-6 flex flex-col items-center gap-3">
            {currentSentence && (
              // Until the saved sentence arrives we only hold its place (invisible): showing the built-in default for a moment
              // and then swapping it for the saved one was the flash of old text.
              <p
                aria-hidden={!loaded}
                className={`max-w-2xl text-balance text-base font-normal leading-8 text-muted-foreground transition-opacity duration-200 sm:text-lg md:text-xl ${loaded ? "opacity-100" : "opacity-0"}`}
              >
                {currentSentence}
              </p>
            )}

            {/* Admin place to edit or add sentence */}
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setFormEn(settings.sentenceEn);
                  setFormAr(settings.sentenceAr);
                  setIsEditing(true);
                }}
                className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/80 px-3.5 py-1.5 text-xs font-black text-muted-foreground hover:text-foreground hover:border-primary/40 hover:bg-muted transition-all shadow-sm"
              >
                <Pencil size={13} className="text-primary" />
                {currentSentence
                  ? (ar ? "تعديل الجملة" : "Edit sentence")
                  : (ar ? "+ إضافة جملة تحت الشعار" : "+ Add sentence under logo")}
              </button>
            )}
          </div>
        ) : (
          /* Inline Admin Editor */
          <form
            onSubmit={handleSave}
            className="mt-6 w-full max-w-xl rounded-2xl border border-primary/40 bg-card/95 p-5 shadow-2xl backdrop-blur-md text-start space-y-4 animate-in fade-in zoom-in-95 duration-200"
          >
            <div className="flex items-center justify-between border-b border-border/70 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-amber-500" />
                <span className="text-sm font-black text-foreground">
                  {ar ? "تعديل الجملة التعريفية تحت الشعار" : "Edit Sentence Under Logo"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="rounded-lg p-1 text-muted-foreground hover:text-foreground hover:bg-muted"
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-muted-foreground mb-1.5">
                English Sentence
              </label>
              <textarea
                value={formEn}
                onChange={(e) => setFormEn(e.target.value)}
                placeholder="e.g. Medical Question Bank & Clinical Cases — Empowering the next generation of physicians."
                rows={2}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-muted-foreground mb-1.5" dir="rtl">
                الجملة بالعربية
              </label>
              <textarea
                value={formAr}
                onChange={(e) => setFormAr(e.target.value)}
                placeholder="مثال: بنك الأسئلة والحالات السريرية الطبية — نحو تمكين جيل الأطباء القادم."
                rows={2}
                dir="rtl"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                disabled={saving}
                className="rounded-xl border border-border px-4 py-2 text-xs font-bold text-muted-foreground hover:bg-muted"
              >
                {ar ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-black text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    {ar ? "جارِ الحفظ..." : "Saving..."}
                  </>
                ) : (
                  <>
                    <Check size={14} />
                    {ar ? "حفظ التغييرات" : "Save changes"}
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </header>
  );
}
