import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, ImageOff } from "lucide-react";
import { toast } from "sonner";
import { IconButton } from "@/components/committee/parts";
import { useCommitteeRole } from "@/hooks/useCommitteeRole";
import { supabase } from "@/integrations/supabase/client";
import { compressImage } from "@/lib/image-compress";

/*
 * An admin's own picture for a subject, set on its tile. It is kept in committee_subjects.image_url and
 * shows on the AQUA side and the University side. The file goes beside the course pictures, a place
 * that everyone can read and only admins can write to.
 */

/** The admin's buttons for a subject's picture: add or change it, and take it off again. */
export function SubjectPicture({
  id,
  name,
  image,
}: {
  id: string;
  name: string;
  image: string | null | undefined;
}) {
  const { isAdmin } = useCommitteeRole();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  if (!isAdmin) return null;

  async function save(path: string | null) {
    const { data, error } = await supabase
      .from("committee_subjects")
      .update({ image_url: path })
      .eq("id", id)
      .select("id");
    if (error) throw error;
    if (!data?.length) throw new Error("The picture was not saved. Only an admin can change it.");
    await Promise.all(
      ["committee-year", "committee-subject", "committee-aqua-subject-info"].map((key) =>
        qc.invalidateQueries({ queryKey: [key] }),
      ),
    );
  }

  async function run(work: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await work();
      toast.success(done);
    } catch (e) {
      toast.error((e as Error)?.message || "The picture could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  const add = (file: File) =>
    run(async () => {
      if (!file.type.startsWith("image/")) throw new Error("Choose a picture.");
      const img = await compressImage(file, { maxEdge: 1400 });
      const path = `subjects/${id}/${Date.now()}.${img.ext}`;
      const { error } = await supabase.storage.from("course-images").upload(path, img.file, {
        cacheControl: "31536000",
        contentType: img.contentType,
      });
      if (error) throw error;
      await save(path);
    }, `Picture added to ${name}`);

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label={`Picture for ${name}`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void add(file);
        }}
      />
      <IconButton
        icon={ImagePlus}
        label={busy ? "Saving the picture" : image ? "Change picture" : "Add picture"}
        disabled={busy}
        onClick={() => input.current?.click()}
      />
      {image && (
        <IconButton
          icon={ImageOff}
          label="Remove my picture"
          danger
          disabled={busy}
          onClick={() => {
            if (confirm(`Remove your picture from ${name}?`))
              void run(() => save(null), `Picture removed from ${name}`);
          }}
        />
      )}
    </>
  );
}
