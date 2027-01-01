import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { PushToggle } from "@/components/PushToggle";
import { PROFILE as c } from "@/components/study/room/menu-copy";
import {
  ProfileView,
  type Details,
  type Role,
  type Said,
} from "@/components/study/room/ProfileView";
import { RoomShell } from "@/components/study/room/RoomShell";
import { RoomBlank } from "@/components/study/room/RoomWait";
import { refreshAuthProfile, useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { getCustomerPortalUrl } from "@/utils/payments.functions";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Profile Settings — AquaQBank" },
      {
        name: "description",
        content: "Update your name, contact details, notifications and password on AquaQBank.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Profile Settings — AquaQBank" },
      { property: "og:description", content: "Manage your account details and security." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const auth = useAuth();
  const { user, profile, loading } = auth;
  const navigate = useNavigate();
  const portal = useServerFn(getCustomerPortalUrl);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login", search: { next: "/profile" }, replace: true });
  }, [loading, user, navigate]);

  // "Notifications" in the account menu opens this page at that part, which is only here once the account is.
  const here = !loading && !!user;
  useEffect(() => {
    if (here && window.location.hash === "#notifications") {
      document.getElementById("notifications")?.scrollIntoView();
    }
  }, [here]);

  const meta = (user?.user_metadata ?? {}) as Record<string, string | undefined>;
  const given = {
    full_name: meta.full_name || meta.name || "",
    username: meta.username || user?.email?.split("@")[0] || "",
    phone: meta.phone || "",
  };

  // An account without a profile row yet gets one, so that the form has something to save to.
  useEffect(() => {
    if (loading || !user || profile) return;
    void (async () => {
      await supabase.from("profiles").upsert(
        {
          id: user.id,
          email: user.email ?? "",
          full_name: given.full_name,
          username: given.username || user.id,
          phone: given.phone || null,
        },
        { onConflict: "id" },
      );
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, profile]);

  async function save({ fullName, username, phone }: Details): Promise<Said> {
    if (!user) return { ok: false, words: c.signedOut };
    const taken = async (column: "username" | "phone", value: string) => {
      const { data } = await supabase
        .from("profiles")
        .select("id")
        .eq(column, value)
        .neq("id", user.id)
        .maybeSingle();
      return !!data;
    };
    try {
      if (username !== profile?.username && (await taken("username", username))) {
        return { ok: false, words: c.usernameTaken };
      }
      if (phone && phone !== profile?.phone && (await taken("phone", phone))) {
        return { ok: false, words: c.phoneTaken };
      }
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName,
          username,
          phone: phone || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);
      if (error) return { ok: false, words: error.message };
      // The rest of the site greets them by the new name at once.
      void refreshAuthProfile();
      return { ok: true, words: c.saved };
    } catch (e) {
      return { ok: false, words: e instanceof Error ? e.message : String(e) };
    }
  }

  async function changePassword(current: string, next: string): Promise<Said> {
    if (!user?.email) return { ok: false, words: c.signedOut };
    const signIn = await supabase.auth.signInWithPassword({ email: user.email, password: current });
    if (signIn.error) return { ok: false, words: c.wrongCurrent };
    const { error } = await supabase.auth.updateUser({ password: next });
    return error ? { ok: false, words: error.message } : { ok: true, words: c.changed };
  }

  async function sendReset(): Promise<Said> {
    if (!user?.email) return { ok: false, words: c.signedOut };
    const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return error
      ? { ok: false, words: error.message }
      : { ok: true, words: c.resetSent(user.email) };
  }

  async function openBilling(): Promise<Said | null> {
    try {
      const res = await portal({ data: { returnUrl: window.location.href } });
      if (!res?.portalUrl) return { ok: false, words: c.billingFailed };
      window.open(res.portalUrl, "_blank", "noopener,noreferrer");
      return null;
    } catch (e) {
      // "No saved payment profile found yet" also arrives here, in words made for the student.
      return { ok: false, words: e instanceof Error ? e.message : c.billingFailed };
    }
  }

  const role: Role = auth.isRealAdmin
    ? "admin"
    : auth.isGolden
      ? "golden"
      : auth.isTeacher
        ? "teacher"
        : auth.isCommittee
          ? "committee"
          : auth.isQa
            ? "qa"
            : "student";
  const roleText = auth.isGolden
    ? c.roleText.golden
    : auth.isCommitteeEn
      ? c.roleText.committeeEn
      : auth.isCommittee
        ? c.roleText.committeeAr
        : undefined;

  return (
    <RoomShell place="profile">
      {loading || !user ? (
        <RoomBlank />
      ) : (
        <ProfileView
          // The profile row arrives after the sign-in; the form starts again from it, once.
          key={profile ? "profile" : "account"}
          email={profile?.email || user.email || ""}
          first={{
            fullName: profile ? (profile.full_name ?? "") : given.full_name,
            username: profile ? (profile.username ?? "") : given.username,
            phone: (profile ? profile.phone : given.phone) ?? "",
          }}
          role={role}
          roleText={roleText}
          since={user.created_at}
          notifications={<PushToggle />}
          onSave={save}
          onPassword={changePassword}
          onReset={sendReset}
          onBilling={openBilling}
        />
      )}
    </RoomShell>
  );
}
