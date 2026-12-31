import type { SectionNode } from "@/lib/site-structure";
import { SiteHeader } from "@/components/SiteHeader";
import { EventEntryButtons } from "@/components/events/EventButtons";
import { InstallAppBanner } from "@/components/InstallAppButton";
import { NotificationsPrompt } from "@/components/NotificationsPrompt";
import { SectionRenderer } from "@/components/pagebuilder/SectionRenderer";
import { Closing } from "@/components/home/front/Closing";
import { FrontBar } from "@/components/home/front/FrontBar";
import { Makers } from "@/components/home/front/Makers";
import { Opening } from "@/components/home/front/Opening";
import { Spotter } from "@/components/home/front/Spotter";
import { Years } from "@/components/home/front/Years";
import { useAuth } from "@/hooks/useAuth";
import "@/components/home/front/front.css";
import "@/components/home/front/home.css";

/**
 * The home page. The order is fixed here; a built-in section switched off in the admin stays off,
 * and sections added there come before what people ask.
 */
export function FrontPage({ tree }: { tree?: SectionNode[] }) {
  const { user, loading } = useAuth();
  const signedIn = !!user;
  const on = (key: string) => tree?.find((n) => n.builtin_key === key)?.visible !== false;
  const added = tree?.filter((n) => !n.builtin_key && n.visible !== false) ?? [];
  return (
    <div className="fp hp min-h-screen">
      {signedIn && <SiteHeader />}
      <Opening
        signedIn={signedIn}
        bar={signedIn ? null : loading ? <div className="fp-bar-in" /> : <FrontBar />}
      />
      <EventEntryButtons />
      {/* The years stand where the universities did, and keep their switch. For the cards of the
          universities again, put back <Universities /> from Universities.tsx. */}
      {on("universities") && <Years totals={false} />}
      <Spotter />
      {on("feature2") && <Makers />}
      {added.map((node) => (
        <div key={node.id} className="fp-wrap fp-sec">
          <SectionRenderer node={node} />
        </div>
      ))}
      {on("footer_cta") && <Closing />}
      <InstallAppBanner />
      <NotificationsPrompt />
    </div>
  );
}
