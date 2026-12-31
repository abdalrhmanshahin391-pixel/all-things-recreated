import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { useAuth } from "@/hooks/useAuth";
import "@/components/home/front/front.css";
import "@/components/admin/admin.css";

export const Route = createFileRoute("/admin")({ component: AdminLayout });

/** What every admin page shares: the site's bar, the way back to the tools, and the look (.ad). */
function AdminLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { isAdmin, isCommitteeHead } = useAuth();
  const inside = path.replace(/\/$/, "") !== "/admin";

  // Windows, menus and messages open on the body, outside .ad: they take the same look from here.
  useEffect(() => {
    document.body.classList.add("ad-on");
    return () => document.body.classList.remove("ad-on");
  }, []);

  return (
    <div className="fp ad min-h-screen">
      <SiteHeader />
      {inside && (isAdmin || isCommitteeHead) && (
        <div className="fp-wrap ad-back">
          <Link to="/admin">
            <ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" />
            All tools
          </Link>
        </div>
      )}
      <Outlet />
    </div>
  );
}
