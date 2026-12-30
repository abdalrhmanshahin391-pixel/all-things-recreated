import type { SectionNode } from "@/lib/site-structure";
import { SiteHeader } from "@/components/SiteHeader";
import { EventEntryButtons } from "@/components/events/EventButtons";
import { InstallAppBanner } from "@/components/InstallAppButton";
import { NotificationsPrompt } from "@/components/NotificationsPrompt";
import { SectionRenderer } from "@/components/pagebuilder/SectionRenderer";
import { Closing } from "@/components/home/front/Closing";
import { FrontBar } from "@/components/home/front/FrontBar";
import { Library } from "@/components/home/front/Library";
import { Makers } from "@/components/home/front/Makers";
import { Opening } from "@/components/home/front/Opening";
import { Packages } from "@/components/home/front/Packages";
import { QuestionBank } from "@/components/home/front/QuestionBank";
import { Universities } from "@/components/home/front/Universities";
import { useAuth } from "@/hooks/useAuth";
import "@/components/home/front/front.css";

/**
 * The home page. The order is fixed here; a built-in section switched off in the admin stays off,
 * and sections added there come before the closing part.
 */
export function FrontPage({ tree }: { tree?: SectionNode[] }) {
  const { user, loading } = useAuth();
  const signedIn = !!user;
  const on = (key: string) => tree?.find((n) => n.builtin_key === key)?.visible !== false;
  const added = tree?.filter((n) => !n.builtin_key && n.visible !== false) ?? [];
  return (
    <div className="fp min-h-screen">
      {signedIn && <SiteHeader />}
      <Opening signedIn={signedIn} bar={!signedIn && !loading ? <FrontBar /> : null} />
      <EventEntryButtons />
      {on("universities") && <Universities />}
      {on("results") && <QuestionBank />}
      {on("feature1") && <Library />}
      {on("feature2") && <Makers />}
      {on("packages") && <Packages />}
      {added.map((node) => (
        <div key={node.id} className="fp-wrap fp-sec">
          <SectionRenderer node={node} />
        </div>
      ))}
      {on("footer_cta") && <Closing signedIn={signedIn} />}
      <InstallAppBanner />
      <NotificationsPrompt />
    </div>
  );
}
