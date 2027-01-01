import { useEffect, useState } from "react";
import { Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import "@/components/study/room/room.css";
import { Switch } from "@/components/ui/switch";
import { editSectionOrTopic } from "@/lib/subjects.functions";

export type EditSource = {
  type: "section" | "topic";
  id: string;
  name: string;
  specialLabel: string | null;
};

const LABELS = ["Test", "Important", "High yield", "New"];
const MAX_LABEL = 24;

/** The badge students see on a special topic. */
export function SpecialBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold text-accent-foreground">
      <Star className="h-3 w-3 fill-current" aria-hidden /> <bdi>{label}</bdi>
    </span>
  );
}

/** Admin: rename a section or a topic, and make a topic special (a label and a highlighted row). */
export function EditTopicDialog({
  source,
  onClose,
  onSaved,
}: {
  source: EditSource | null;
  onClose: () => void;
  onSaved: (saved: EditSource) => void;
}) {
  const save = useServerFn(editSectionOrTopic);
  const [name, setName] = useState("");
  const [special, setSpecial] = useState(false);
  const [label, setLabel] = useState(LABELS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!source) return;
    setName(source.name);
    setSpecial(Boolean(source.specialLabel));
    setLabel(source.specialLabel ?? LABELS[0]);
    setBusy(false);
    setError(null);
  }, [source]);

  const topic = source?.type === "topic";
  const cleanName = name.trim();
  const cleanLabel = label.trim();
  const nextLabel = topic && special ? cleanLabel : null;
  const changedName = Boolean(source) && cleanName !== source!.name;
  const changedLabel = Boolean(source) && topic && nextLabel !== source!.specialLabel;
  const ready =
    Boolean(cleanName) && (!special || Boolean(cleanLabel)) && (changedName || changedLabel);

  async function submit() {
    if (!source || !ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      // Only what changed is sent, so renaming works even before the special-topics SQL was run.
      await save({
        data: {
          type: source.type,
          id: source.id,
          ...(changedName ? { name: cleanName } : {}),
          ...(changedLabel ? { specialLabel: nextLabel } : {}),
        },
      });
      toast.success("Saved");
      onSaved({ ...source, name: cleanName, specialLabel: nextLabel });
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Could not save. Please try again.");
      setBusy(false);
    }
  }

  const field =
    "mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm";

  return (
    <Dialog open={!!source} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sr sr-dialog sr-edit">
        <DialogTitle>{topic ? "Edit topic" : "Rename section"}</DialogTitle>
        <DialogDescription>Questions, results and flags stay as they are.</DialogDescription>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label className="block text-sm font-semibold">
            Name
            <textarea
              dir="auto"
              rows={2}
              value={name}
              maxLength={200}
              disabled={busy}
              onChange={(e) => setName(e.target.value.replace(/\n/g, " "))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void submit();
                }
              }}
              className={`${field} resize-none`}
            />
          </label>

          {topic && (
            <div className="rounded-xl border border-border p-4">
              <label className="flex cursor-pointer items-center gap-3">
                <span className="flex-1">
                  <span className="block text-sm font-semibold">Special topic</span>
                  <span className="block text-xs text-muted-foreground">
                    Highlights it in the list and adds a label.
                  </span>
                </span>
                <Switch
                  checked={special}
                  onCheckedChange={setSpecial}
                  disabled={busy}
                  aria-label="Special topic"
                />
              </label>
              {special && (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {LABELS.map((l) => (
                      <button
                        key={l}
                        type="button"
                        aria-pressed={cleanLabel === l}
                        onClick={() => setLabel(l)}
                        className={`min-h-9 rounded-full border px-3 text-sm font-semibold ${cleanLabel === l ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"}`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                  <label className="block text-sm font-semibold">
                    Label
                    <input
                      dir="auto"
                      value={label}
                      maxLength={MAX_LABEL}
                      disabled={busy}
                      onChange={(e) => setLabel(e.target.value)}
                      className={field}
                    />
                  </label>
                  {cleanLabel && (
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      Students see <SpecialBadge label={cleanLabel} />
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <div className="sr-dialog-go">
            <button type="button" className="sr-btn sr-btn-quiet" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="sr-btn" disabled={!ready || busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
