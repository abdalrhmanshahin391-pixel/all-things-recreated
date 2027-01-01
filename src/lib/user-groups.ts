import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type GroupKind =
  "manual" | "everyone" | "admins" | "committee" | "course_owners" | "package_owners" | "no_course";

export type UserGroup = {
  id: string;
  name: string;
  color: string;
  kind: GroupKind;
  course_id: string | null;
  package_id: string | null;
  created_at: string;
};

const db = (table: string) => (supabase.from as any)(table);

export function useUserGroups() {
  return useQuery({
    queryKey: ["user-groups"],
    queryFn: async () => {
      const { data, error } = await db("user_groups")
        .select("*")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as UserGroup[];
    },
  });
}

export function useGroupCounts() {
  return useQuery({
    queryKey: ["user-group-counts"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_group_counts");
      if (error) throw error;
      const map: Record<string, number> = {};
      for (const r of (data ?? []) as { group_id: string; member_count: number }[]) {
        map[r.group_id] = Number(r.member_count);
      }
      return map;
    },
  });
}

export function useAnnouncementAudiences() {
  return useQuery({
    queryKey: ["announcement-audiences"],
    queryFn: async () => {
      const { data, error } = await db("announcement_audiences").select("*");
      if (error) throw error;
      const map: Record<string, string[]> = {};
      for (const r of (data ?? []) as { announcement_id: string; group_id: string }[]) {
        (map[r.announcement_id] ||= []).push(r.group_id);
      }
      return map;
    },
  });
}

export async function setAudience(announcementId: string, groupId: string, on: boolean) {
  if (on) {
    const { error } = await db("announcement_audiences").insert({
      announcement_id: announcementId,
      group_id: groupId,
    });
    if (error) throw error;
  } else {
    const { error } = await db("announcement_audiences")
      .delete()
      .eq("announcement_id", announcementId)
      .eq("group_id", groupId);
    if (error) throw error;
  }
}
