import { useState } from "react";
import { Check, Folder, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ensureAquaCategory, explainAquaError, type AquaResource } from "@/lib/committee-aqua";
import {
  CommitteeDialog,
  Field,
  inputCls,
  primaryBtn,
  primaryBtnStyle,
} from "@/components/committee/Dialog";

/*
 * The sections of a subject's AQUA summaries. A section is a folder row, and a summary is in it by its
 * parent_resource_id: the database does not count that as a change, so sorting never sends a summary back to QA.
 */

export type Group = { id: string | null; title: string; items: AquaResource[] };

/** The summaries under their sections; what is in none comes last. */
export function groupSummaries(sections: AquaResource[], resources: AquaResource[]): Group[] {
  const known = new Set(sections.map((s) => s.id));
  const loose = resources.filter((r) => !r.parent_resource_id || !known.has(r.parent_resource_id));
  return [
    ...sections.map((s) => ({
      id: s.id as string | null,
      title: s.title,
      items: resources.filter((r) => r.parent_resource_id === s.id),
    })),
    ...(loose.length ? [{ id: null, title: "Other summaries", items: loose }] : []),
  ];
}

/** Puts summaries in a section, or in none. */
async function place(ids: string[], section: string | null) {
  if (!ids.length) return;
  const { data, error } = await supabase
    .from("committee_resources")
    .update({ parent_resource_id: section })
    .in("id", ids)
    .select("id");
  if (error) throw new Error(explainAquaError(error));
  if ((data?.length ?? 0) < ids.length)
    throw new Error("Some summaries could not be moved. Sign in again and try once more.");
}

/** The summaries stay in the subject. Deleting a folder would delete what is in it, so they are emptied first. */
export async function deleteSections(sections: AquaResource[]) {
  const ids = sections.map((s) => s.id);
  if (!ids.length) return;
  const { error: outError } = await supabase
    .from("committee_resources")
    .update({ parent_resource_id: null })
    .in("parent_resource_id", ids);
  if (outError) throw new Error(explainAquaError(outError));
  const { count, error: countError } = await supabase
    .from("committee_resources")
    .select("id", { count: "exact", head: true })
    .in("parent_resource_id", ids);
  if (countError || count !== 0)
    throw new Error("Nothing was deleted: the summaries could not be moved out first.");
  const { data, error } = await supabase
    .from("committee_resources")
    .delete()
    .in("id", ids)
    .eq("kind", "folder")
    .select("id");
  if (error) throw new Error(explainAquaError(error));
  if ((data?.length ?? 0) < ids.length)
    throw new Error("Not every section could be deleted. The summaries are all still here.");
}

/** A new section, or an existing one: its name, and which summaries are in it. */
export function SectionDialog({
  subjectId,
  editing,
  sections,
  resources,
  onClose,
  onSaved,
}: {
  subjectId: string;
  editing: AquaResource | null;
  sections: AquaResource[];
  resources: AquaResource[];
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const before = editing
    ? resources.filter((r) => r.parent_resource_id === editing.id).map((r) => r.id)
    : [];
  const [name, setName] = useState(editing?.title ?? "");
  const [inside, setInside] = useState<string[]>(before);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    const title = name.trim();
    if (!title) return setErr("Write the name of the section.");
    if (sections.some((s) => s.id !== editing?.id && s.title.toLowerCase() === title.toLowerCase()))
      return setErr("There is already a section with this name.");
    setSaving(true);
    setErr(null);
    try {
      const table = supabase.from("committee_resources") as any;
      const { data, error } = editing
        ? await table.update({ title }).eq("id", editing.id).select("id").maybeSingle()
        : await table
            .insert({
              category_id: await ensureAquaCategory(subjectId),
              parent_resource_id: null,
              kind: "folder",
              title,
              sort_order: sections.length,
            })
            .select("id")
            .single();
      if (error) throw new Error(explainAquaError(error));
      if (!data?.id) throw new Error("The section could not be saved. Sign in again and try.");
      await place(
        inside.filter((id) => !before.includes(id)),
        data.id,
      );
      await place(
        before.filter((id) => !inside.includes(id)),
        null,
      );
      toast.success(editing ? "Section saved" : "Section added");
      onSaved(data.id);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <CommitteeDialog title={editing ? "Edit section" : "Add section"} onClose={onClose}>
      <Field label="Name">
        <input
          className={inputCls}
          value={name}
          maxLength={120}
          autoFocus
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void save()}
          placeholder="e.g. First control"
        />
      </Field>
      {resources.length > 0 && (
        <Field group label="Summaries in this section">
          <ul className="cm-ticks">
            {resources.map((r) => {
              const other = sections.find(
                (s) => s.id === r.parent_resource_id && s.id !== editing?.id,
              );
              return (
                <li key={r.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={inside.includes(r.id)}
                      onChange={(e) =>
                        setInside(
                          e.target.checked ? [...inside, r.id] : inside.filter((x) => x !== r.id),
                        )
                      }
                    />
                    <span>
                      <bdi>{r.title}</bdi>
                      {other && <small>Now in {other.title}</small>}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </Field>
      )}
      <p className="cm-small">Sorting summaries does not send them back to QA.</p>
      {err && (
        <p className="cm-error" role="alert">
          {err}
        </p>
      )}
      <button
        type="button"
        onClick={save}
        disabled={saving}
        className={primaryBtn}
        style={primaryBtnStyle}
      >
        {saving && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
        {editing ? "Save section" : "Add section"}
      </button>
    </CommitteeDialog>
  );
}

/** One summary, to another section of the same subject: pressing the section moves it. */
export function MoveDialog({
  summary,
  sections,
  onClose,
  onSaved,
}: {
  summary: AquaResource;
  sections: AquaResource[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const now = sections.find((s) => s.id === summary.parent_resource_id)?.id ?? null;
  const [going, setGoing] = useState<string | null | undefined>(undefined);
  const [err, setErr] = useState<string | null>(null);
  const places: { id: string | null; title: string }[] = [
    ...sections,
    { id: null, title: "No section" },
  ];

  async function move(to: string | null, title: string) {
    setGoing(to);
    setErr(null);
    try {
      await place([summary.id], to);
      toast.success(to ? `Moved to ${title}` : "Taken out of its section");
      onSaved();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not move it.");
      setGoing(undefined);
    }
  }

  return (
    <CommitteeDialog title="Move to section" onClose={onClose}>
      <p className="cm-small">
        <bdi>{summary.title}</bdi>
      </p>
      <ul className="cm-ticks">
        {places.map((p) => (
          <li key={p.id ?? "none"}>
            <button
              type="button"
              disabled={p.id === now || going !== undefined}
              onClick={() => void move(p.id, p.title)}
            >
              <Folder size={18} aria-hidden="true" />
              <span>
                <bdi>{p.title}</bdi>
                {p.id === now && <small>It is here now</small>}
              </span>
              {p.id === now && <Check size={18} aria-hidden="true" />}
              {going === p.id && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
            </button>
          </li>
        ))}
      </ul>
      {err && (
        <p className="cm-error" role="alert">
          {err}
        </p>
      )}
      <p className="cm-small">Moving it does not send it back to QA.</p>
    </CommitteeDialog>
  );
}
