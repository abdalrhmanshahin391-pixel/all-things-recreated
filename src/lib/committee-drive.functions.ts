import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import {
  driveEnsureFolderPath,
  driveStartResumable,
  driveMakePublic,
  driveDelete,
  driveAbout,
  driveFolderPathForCategory,
  assertCommitteeManager,
  driveUploadBytes,
  driveListNames,
  driveRename,
  driveReadTextFile,
  driveWriteTextFile,
  SNAPSHOT_FOLDER,
} from "@/lib/committee-drive.server";
import { driveNameFor } from "@/lib/drive-names";

/** Where the private attachments for QA go (next to the panel's own "QA PDFs"). */
const QA_ATTACHMENTS_FOLDER = ["QA PDFs", "Member attachments"] as const;

export const startDriveUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        categoryId: z.string().uuid().nullable().optional(),
        fileName: z.string().min(1).max(300),
        mimeType: z.string().default("application/pdf"),
        size: z.number().int().nonnegative().optional(),
        /** a file only QA reads (attachments for review): kept in a private folder, never made public */
        privateQa: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertCommitteeManager(context);
    const path = data.privateQa
      ? [...QA_ATTACHMENTS_FOLDER]
      : await driveFolderPathForCategory(context.supabase, data.categoryId ?? null);
    const folderId = await driveEnsureFolderPath(path);
    const uploadUrl = await driveStartResumable({
      name: data.fileName,
      mimeType: data.mimeType,
      parentId: folderId,
      size: data.size,
    });
    return { uploadUrl, folderId, folderPath: path.join(" / ") };
  });

export const finishDriveUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ fileId: z.string().min(5) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertCommitteeManager(context);
    return await driveMakePublic(data.fileId);
  });

/** Fallback for browsers where the direct upload is blocked. Small files only. */
export const uploadDriveBase64 = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        categoryId: z.string().uuid().nullable().optional(),
        fileName: z.string().min(1).max(300),
        mimeType: z.string().default("application/pdf"),
        base64: z.string().min(10),
        privateQa: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertCommitteeManager(context);
    const bin = atob(data.base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (bytes.length > 24 * 1024 * 1024) throw new Error("File too large for the fallback upload path");
    const path = data.privateQa
      ? [...QA_ATTACHMENTS_FOLDER]
      : await driveFolderPathForCategory(context.supabase, data.categoryId ?? null);
    const folderId = await driveEnsureFolderPath(path);
    const fileId = await driveUploadBytes({
      name: data.fileName,
      mimeType: data.mimeType,
      parentId: folderId,
      bytes,
    });
    if (data.privateQa) return { fileId, name: data.fileName, webViewLink: "", downloadLink: "", size: bytes.length };
    return await driveMakePublic(fileId);
  });

export const deleteDriveFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ fileId: z.string().min(5) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertCommitteeManager(context);
    await driveDelete(data.fileId);
    return { ok: true };
  });

/* ---- The names of the PDFs in Drive: a download is called what its file is called there ---- */

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data: ok } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!ok) throw new Error("Forbidden: admins only");
}

const OLD_NAMES = "old-file-names.json";

async function oldNames(): Promise<Record<string, string>> {
  const kept = await driveReadTextFile(SNAPSHOT_FOLDER, OLD_NAMES);
  return kept ? (JSON.parse(kept.text) as Record<string, string>) : {};
}

export const listDriveNames = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ page: z.string().max(4000).nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    return await driveListNames(data.page);
  });

/** Writes down the names that are about to change, next to the library backup in Drive. The first name of a file stays. */
export const keepOldDriveNames = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({ names: z.array(z.object({ fileId: z.string().min(5).max(200), name: z.string().max(1000) })).max(20000) })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const all = await oldNames();
    for (const { fileId, name } of data.names) all[fileId] ??= name;
    await driveWriteTextFile(SNAPSHOT_FOLDER, OLD_NAMES, JSON.stringify(all));
    return { ok: true };
  });

export const readOldDriveNames = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    return { names: await oldNames() };
  });

export const renameDriveFiles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        items: z
          .array(z.object({ fileId: z.string().min(5).max(200), name: z.string().min(1).max(1000) }))
          .min(1)
          .max(20),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const results = await Promise.allSettled(data.items.map((x) => driveRename(x.fileId, x.name)));
    return {
      failed: results.flatMap((r, i) =>
        r.status === "rejected"
          ? [{ fileId: data.items[i].fileId, why: String((r.reason as Error)?.message ?? r.reason).slice(0, 200) }]
          : [],
      ),
    };
  });

/** After a title was changed on the website: its file in Drive gets the same name. */
export const nameDriveFileOf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ resourceId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertCommitteeManager(context);
    const { data: row } = await context.supabase
      .from("committee_resources")
      .select("title, kind, drive_file_id")
      .eq("id", data.resourceId)
      .maybeSingle();
    if (!row?.drive_file_id || row.kind !== "pdf") return { ok: false };
    await driveRename(row.drive_file_id, driveNameFor(row.title, ".pdf"));
    return { ok: true };
  });

export const driveAccountStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertCommitteeManager(context);
    return await driveAbout();
  });