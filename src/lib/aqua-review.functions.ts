import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Sends a pending AQUA summary to Final approval in the QA panel (after saving it, or again after a failure). */
export const sendAquaToQa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ resourceId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed } = await context.supabase.rpc("can_manage_committee", { _user_id: context.userId });
    if (!allowed) throw new Error("Only the committee can send summaries to QA.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendToPanel } = await import("@/lib/aqua-review.server");
    return await sendToPanel(supabaseAdmin, data.resourceId);
  });
