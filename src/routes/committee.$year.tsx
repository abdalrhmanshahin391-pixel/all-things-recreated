import { Outlet, createFileRoute } from "@tanstack/react-router";
import { SignedOutNotice } from "@/components/committee/SignedOutNotice";
import { CommitteeShell } from "@/components/committee/parts";
import { useAuth } from "@/hooks/useAuth";

function YearGate() {
  const { user, loading } = useAuth();
  if (loading) return <CommitteeShell>{null}</CommitteeShell>;
  if (!user) return <SignedOutNotice />;
  return <Outlet />;
}

export const Route = createFileRoute("/committee/$year")({
  component: YearGate,
});
