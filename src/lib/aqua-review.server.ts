/**
 * AQUA summaries and QA (server only).
 *
 * A new or changed AQUA summary is 'pending' (the database trigger committee_resources_review_gate does that).
 * This file sends it to the Final approval page of the AquaQadmin panel, and the panel answers with QA's decision
 * through /api/qa-decision. Both directions use the shared key: QA_PUBLISH_KEY here = WEBSITE_PUBLISH_KEY there.
 *
 *   QA_PANEL_URL     the address of the panel (only its origin is used)
 *   QA_PUBLISH_KEY   the shared key
 */

type Db = any;

export type ReviewSubmission = {
  resource_id: string;
  revision: number;
  kind: "pdf" | "link" | "video";
  title: string;
  description: string;
  url: string | null;
  drive_file_id: string | null;
  drive_web_link: string | null;
  file_name: string | null;
  file_size: number | null;
  /** 1 = First course ... 6 = Sixth course */
  year_number: number | null;
  year_name: string;
  /** 1 or 2 */
  semester_number: number | null;
  semester_name: string;
  subject_id: string;
  subject_name: string;
  page_path: string;
  submitted_by_name: string;
  /** the website account that sent it: the panel links it to the member's panel account */
  submitted_by_id: string | null;
  submitted_by_email: string;
  submitted_at: string | null;
  /** only for QA: the member's note and extra PDFs (private Drive files); never shown to students */
  member_note: string;
  extra_files: ExtraFile[];
};

export type ExtraFile = { drive_file_id: string; name: string; size: number | null };

export async function readExtras(db: Db, resourceId: string): Promise<{ note: string; files: ExtraFile[] }> {
  const { data } = await db.from("committee_resource_qa_extras").select("note, files").eq("resource_id", resourceId).maybeSingle();
  const files = (Array.isArray(data?.files) ? data.files : [])
    .filter((f: any) => f && typeof f.drive_file_id === "string" && f.drive_file_id)
    .map((f: any) => ({ drive_file_id: String(f.drive_file_id), name: String(f.name || "attachment.pdf"), size: Number(f.size) || null }));
  return { note: String(data?.note ?? ""), files };
}

/** QA approved the summary: its attachments are not needed any more (the Drive files and the row go). */
export async function deleteExtras(db: Db, resourceId: string) {
  const { files } = await readExtras(db, resourceId);
  if (files.length) {
    const drive = await import("@/lib/committee-drive.server");
    for (const f of files) await drive.driveDelete(f.drive_file_id).catch((e: unknown) => console.warn("extra delete failed", e));
  }
  await db.from("committee_resource_qa_extras").delete().eq("resource_id", resourceId);
}

export function sameSecret(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Everything the panel needs to show one summary in Final approval. */
export async function buildSubmission(db: Db, resourceId: string): Promise<ReviewSubmission> {
  const { data: r, error } = await db
    .from("committee_resources")
    .select(
      "id, category_id, title, kind, description, url, drive_file_id, drive_web_link, file_size, review_status, review_revision, review_submitted_by, review_submitted_at",
    )
    .eq("id", resourceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!r) throw new Error("This summary no longer exists.");
  if (r.review_status !== "pending") throw new Error("Only a summary waiting for QA can be sent.");

  const { data: cat } = await db.from("committee_categories").select("subject_id, section").eq("id", r.category_id).maybeSingle();
  if (!cat || cat.section !== "aqua") throw new Error("Only AQUA summaries go to QA.");
  const { data: subject } = await db
    .from("committee_subjects")
    .select("id, name, year_id, semester_id")
    .eq("id", cat.subject_id)
    .maybeSingle();
  const [{ data: year }, { data: semester }, { data: person }] = await Promise.all([
    subject?.year_id
      ? db.from("committee_years").select("year_number, display_name").eq("id", subject.year_id).maybeSingle()
      : Promise.resolve({ data: null }),
    subject?.semester_id
      ? db.from("committee_semesters").select("number, name").eq("id", subject.semester_id).maybeSingle()
      : Promise.resolve({ data: null }),
    r.review_submitted_by
      ? db.from("profiles").select("*").eq("id", r.review_submitted_by).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const extras = await readExtras(db, r.id);
  const p = (person ?? {}) as Record<string, unknown>;
  const name = String(p.full_name || p.display_name || p.username || p.email || "").trim();

  return {
    resource_id: r.id,
    revision: Number(r.review_revision) || 0,
    kind: r.kind,
    title: String(r.title ?? ""),
    description: String(r.description ?? ""),
    url: r.url ?? null,
    drive_file_id: r.drive_file_id ?? null,
    drive_web_link: r.drive_web_link ?? null,
    file_name: r.kind === "pdf" ? `${String(r.title ?? "summary").replace(/[\\/:*?"<>|]/g, "_").slice(0, 140)}.pdf` : null,
    file_size: r.file_size ?? null,
    year_number: year?.year_number ?? null,
    year_name: String(year?.display_name ?? ""),
    semester_number: semester?.number ?? null,
    semester_name: String(semester?.name ?? ""),
    subject_id: String(subject?.id ?? cat.subject_id),
    subject_name: String(subject?.name ?? ""),
    page_path: year?.year_number && subject?.id ? `/committee/${year.year_number}/${subject.id}` : "/committee",
    submitted_by_name: name,
    submitted_by_id: r.review_submitted_by ?? null,
    submitted_by_email: String(p.email ?? ""),
    submitted_at: r.review_submitted_at ?? null,
    member_note: extras.note,
    extra_files: extras.files,
  };
}

/** Sends one pending summary to the panel and records the result on the summary. */
export async function sendToPanel(db: Db, resourceId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const panelUrl = process.env["QA_PANEL_URL"];
  const key = process.env["QA_PUBLISH_KEY"];
  let revision: number | null = null;
  try {
    if (!panelUrl || !key) throw new Error("Sending to QA is not set up yet: QA_PANEL_URL and QA_PUBLISH_KEY are missing.");
    const submission = await buildSubmission(db, resourceId);
    revision = submission.revision;
    const response = await fetch(`${new URL(panelUrl).origin}/api/website-submission`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-qa-publish-key": key },
      body: JSON.stringify(submission),
    });
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) throw new Error(body.error || `The QA panel did not accept it (${response.status}).`);
    await db
      .from("committee_resources")
      .update({ review_sent_at: new Date().toISOString(), review_send_error: null })
      .eq("id", resourceId)
      .eq("review_revision", revision);
    return { ok: true };
  } catch (e) {
    const error = e instanceof Error ? e.message : "Could not reach the QA panel.";
    let update = db
      .from("committee_resources")
      .update({ review_sent_at: null, review_send_error: error.slice(0, 500) })
      .eq("id", resourceId)
      .eq("review_status", "pending");
    if (revision !== null) update = update.eq("review_revision", revision);
    await update;
    return { ok: false, error };
  }
}

/** Tells students a summary is out, the same way adding one used to (if that notification is switched on). */
export async function announceSummary(db: Db, title: string, path: string) {
  try {
    const { data: settings } = await db.from("notification_settings").select("*").eq("id", true).maybeSingle();
    if (!settings?.on_committee_resource) return;
    const { createAndSend } = await import("@/lib/push.server");
    await createAndSend(
      {
        title_en: "New AQUA summary",
        body_en: title.slice(0, 400),
        title_ar: "ملخص جديد من أكوا",
        body_ar: title.slice(0, 400),
        url: path.slice(0, 400),
      },
      [],
      "on_committee_resource",
      null,
    );
  } catch (e) {
    console.warn("announceSummary failed", e);
  }
}
