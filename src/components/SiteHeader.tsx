import { useEffect, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import {
  Settings,
  LogOut,
  ChevronDown,
  BookOpen,
  Menu,
  X,
  ShieldCheck,
  LayoutGrid,
  Users,
  History,
  Bell,
  GraduationCap,
  Package as PackageIcon,
  Flag,
  Moon,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useLectureStaff } from "@/hooks/useLectureStaff";
import { EventEntryButtons } from "@/components/events/EventButtons";

import { AquaFace } from "@/components/brand/AquaFace";
import { useLang } from "@/components/LanguageProvider";
import { useTheme } from "@/components/ThemeProvider";
import { ThemeButton } from "@/components/ThemeButton";
import { RaziWordmark } from "@/components/brand/RaziWordmark";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { resolveHeaderSkin } from "@/components/header/header-designs";
import { InboxButton } from "@/components/inbox/Inbox";
import { InstallAppButton } from "@/components/InstallAppButton";
import {
  useNavItems,
  canSee,
  navLabel,
  targetHref,
  isExternal,
  type NavItem,
} from "@/lib/site-structure";
import "@/components/header/account-menu.css";
import "@/components/header/site-bar.css";

/**
 * SiteHeader — institutional white top bar.
 * Variant prop is kept for backwards compatibility but no longer changes
 * appearance: the bar is the same on every page (white, 1px border, navy ink),
 * for a calmer, more authoritative feel.
 */
export function SiteHeader(_props: { variant?: "dark" | "light" } = {}) {
  void _props;
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // Floats and shrinks into a glass pill once the page has been scrolled a little.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const { t } = useTranslation();
  const { user, profile, isAdmin, isRealAdmin, isGolden, isTeacher, isQa, isCommittee, isCommitteeHead, adminMode, setAdminMode, loading: authLoading } = useAuth();
  const { lang } = useLang();
  const { dark, toggle: toggleDark } = useTheme();
  const settings = useSiteSettings();
  const skin = resolveHeaderSkin(settings.header_style);
  const isLectureStaff = useLectureStaff();


  
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    function onClick(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      if (target && target.closest("[data-account-menu]")) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // A new page always starts with its menus shut.
  useEffect(() => {
    setOpen(false);
    setMobileOpen(false);
  }, [path]);

  async function handleLogout() {
    setOpen(false);
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  function toggleAdminMode() {
    const next = !adminMode;
    setAdminMode(next);
    if (!next && path.startsWith("/admin")) {
      setOpen(false);
      navigate({ to: "/" });
    }
  }

  const displayName = profile?.username ?? user?.email ?? "";
  const role = isRealAdmin
    ? "Admin"
    : isGolden
      ? "Golden member"
      : isTeacher
        ? "Teacher"
        : isCommitteeHead
          ? "Committee head"
          : isCommittee
            ? "Committee"
            : isQa
              ? "Quality assurance"
              : "Student";

  const allNav = useNavItems("header");
  const navLinks = allNav.filter((l) => canSee(l, { signedIn: !!user, isAdmin }));

  const isActive = (to: string) => {
    if (to === "/universities") return path === "/universities" || path.startsWith("/u/");
    return path === to || path.startsWith(to + "/");
  };

  function NavEntry({ item, mobile }: { item: NavItem; mobile?: boolean }) {
    const href = targetHref(item.target_kind, item.target_value);
    const label = navLabel(item, lang);
    const active = isActive(href);
    const pill = item.style === "pill";
    const cls = mobile
      ? `${skin.navMobile} w-fit ${active ? "text-foreground" : "text-muted-foreground"}`
      : `inline-flex items-center w-fit ${
          pill ? (active ? skin.pillActive : skin.pillIdle) : active ? skin.navActive : skin.navIdle
        }`;
    const style = undefined;
    const close = () => {
      setMobileOpen(false);
      setOpen(false);
    };
    const soonBadge = <span className={skin.soonBadge}>{t("nav.comingSoon")}</span>;

    if (item.coming_soon) {
      return (
        <span
          className={`${cls} opacity-60 cursor-not-allowed select-none`}
          style={style}
          aria-disabled="true"
          title={t("nav.comingSoon")}
        >
          {label}
          {soonBadge}
        </span>
      );
    }
    if (isExternal(item.target_kind, item.target_value)) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" className={cls} style={style} onClick={close}>
          {label}
        </a>
      );
    }
    return (
      <Link
        to={href as any}
        className={cls}
        style={style}
        onClick={close}
        aria-current={active ? "page" : undefined}
      >
        {label}
      </Link>
    );
  }

  /** Signed in: Aqua's face, and the menu under it. Signed out: the way in. */
  function accountBlock() {
    if (authLoading) {
      // Session is still being restored. Rendering the sign-in buttons here is
      // what caused the "signed out for a split second" flash, so show a
      // neutral placeholder instead.
      return <div aria-hidden="true" className="h-9 w-9 rounded-full bg-muted animate-pulse" />;
    }
    if (!user) {
      return (
        <div className="flex items-center gap-2 shrink-0">
          <Link to="/login" className={`${skin.loginBtn} max-[359px]:hidden`}>
            {t("cms.header.login")}
          </Link>
          <Link to="/register" className={`${skin.registerBtn} max-lg:hidden`}>
            {t("cms.header.register")}
          </Link>
        </div>
      );
    }
    return (
      <div className="am" data-account-menu>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="am-btn"
          aria-label="Account menu"
          aria-expanded={open}
          aria-controls={open ? "account-menu" : undefined}
        >
          <AquaFace size={38} />
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        {open && (
          <div id="account-menu" className="am-card" dir="ltr">
            <div className="am-who">
              <AquaFace size={48} />
              <div>
                <p>Hello, {profile?.full_name || displayName}</p>
                <span>{role}</span>
              </div>
            </div>
            <div className="am-list">
              {isRealAdmin && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={adminMode}
                  onClick={toggleAdminMode}
                  className="am-item"
                >
                  <ShieldCheck size={18} />
                  <span className="am-word">Admin mode</span>
                  <span className="am-switch" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                role="switch"
                aria-checked={dark}
                onClick={toggleDark}
                className="am-item"
              >
                <Moon size={18} />
                <span className="am-word">{lang === "ar" ? "الوضع الداكن" : "Dark mode"}</span>
                <span className="am-switch" aria-hidden="true" />
              </button>
              <MenuLink to="/dashboard" icon={<LayoutGrid size={16} />} onClick={() => setOpen(false)}>
                {lang === "ar" ? "لوحتي" : "Dashboard"}
              </MenuLink>
              <MenuLink to="/profile" icon={<Settings size={16} />} onClick={() => setOpen(false)}>
                {t("cms.header.profileSettings")}
              </MenuLink>
              <MenuLink to="/notes" icon={<BookOpen size={16} />} onClick={() => setOpen(false)}>
                {t("cms.header.myNotes")}
              </MenuLink>
              <Link
                to="/profile"
                hash="notifications"
                onClick={() => setOpen(false)}
                className="am-item"
              >
                <Bell size={18} />
                <span className="am-word">{t("cms.header.notifications", { defaultValue: "Notifications" })}</span>
              </Link>
              <MenuLink to="/packages" icon={<PackageIcon size={16} />} onClick={() => setOpen(false)}>
                {t("cms.header.packages", { defaultValue: "Packages" })}
              </MenuLink>
              <InstallAppButton className="am-item" />
              {isQa && !isRealAdmin && (
                <>
                  <hr />
                  <MenuLink to="/admin/question-reports" icon={<Flag size={16} />} onClick={() => setOpen(false)}>
                    Question reports
                  </MenuLink>
                </>
              )}
              {isLectureStaff && !isAdmin && (
                <>
                  <hr />
                  <MenuLink to="/admin/lecture-centre" icon={<GraduationCap size={16} />} onClick={() => setOpen(false)}>
                    My lecture courses
                  </MenuLink>
                </>
              )}
              {(isAdmin || isCommitteeHead) && (
                <>
                  <hr />
                  {isAdmin && (
                    <MenuLink to="/admin" icon={<LayoutGrid size={16} />} onClick={() => setOpen(false)}>
                      Admin
                    </MenuLink>
                  )}
                  {isCommitteeHead && (
                    <>
                      <MenuLink to="/committee/manage-team" icon={<Users size={16} />} onClick={() => setOpen(false)}>
                        Committee team
                      </MenuLink>
                      <MenuLink to="/admin/committee-log" icon={<History size={16} />} onClick={() => setOpen(false)}>
                        Committee log
                      </MenuLink>
                    </>
                  )}
                </>
              )}
              <nav className="am-nav" aria-label="Main">
                <hr />
                <EventEntryButtons place="header" />
                {navLinks.map((l) => (
                  <NavEntry key={l.id} item={l} mobile />
                ))}
              </nav>
              <hr />
              <button type="button" onClick={handleLogout} className="am-item">
                <LogOut size={18} />
                <span className="am-word">{t("cms.header.logout")}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <header className={`sb left-0 right-0 transition-[padding] duration-300 ${skin.header} ${scrolled ? "px-3 pt-2.5" : ""}`}>
      {/* One shell holds the bar, and floats as a glass pill once scrolled. */}
      <div
        className={`sb-shell mx-auto transition-all duration-300 ease-out ${
          scrolled
            ? "max-w-6xl rounded-2xl bg-background/70 shadow-[0_22px_44px_-26px_rgba(0,0,0,0.8)] ring-1 ring-[color:var(--gold)]/25 backdrop-blur-xl lg:rounded-full"
            : "max-w-7xl"
        }`}
      >
      <div
        className={`sb-in mx-auto flex items-center px-4 transition-all duration-300 ease-out md:px-8 ${skin.inner} ${
          scrolled ? "h-16" : "h-[84px]"
        } ${skin.rail ? "" : "justify-between"}`}
      >
        {/* Brand */}
        <Link to="/" className={`sb-brand ${skin.brandWrap} min-w-0 max-w-[calc(100%-5rem)] origin-left overflow-hidden transition-transform duration-300 sm:max-w-none ${scrolled ? "scale-90" : ""}`}>
          <span className="sm:hidden">
            <RaziWordmark size={Math.max(20, Math.round(skin.brandSize * 0.72))} />
          </span>
          <span className="hidden sm:inline">
            <RaziWordmark size={skin.brandSize} />
          </span>
        </Link>

        {/* Center nav */}
        <nav className={`sb-nav ${skin.navWrap}`}>
          <EventEntryButtons place="header" />
          {navLinks.map((l) => (
            <NavEntry key={l.id} item={l} />
          ))}
        </nav>

        {/* Right cluster */}
        <div
          className={`flex min-w-0 shrink-0 flex-nowrap items-center gap-1.5 sm:gap-2 md:gap-3 ${
            skin.rail ? "lg:ps-6 lg:border-s lg:border-border" : ""
          }`}
        >
          <ThemeButton />
          <InboxButton />
          {accountBlock()}

          {/* Signed out, phone and iPad: the links. Signed in, they are in the account menu. */}
          {!user && !authLoading && (
            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden order-last inline-grid shrink-0 place-items-center h-9 w-9 rounded-md border border-border text-foreground hover:bg-muted"
              aria-label="Menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          )}
        </div>
      </div>
      </div>

      {/* Mobile sheet */}
      {mobileOpen && !user && (
        <div className={skin.mobileSheet}>

          <nav className="flex flex-col px-4 py-3">
            <div className="mb-2 flex flex-wrap gap-2">
              <EventEntryButtons place="header" />
            </div>
            {navLinks.map((l) => (
              <NavEntry key={l.id} item={l} mobile />
            ))}
            {!user && !authLoading && (
              <div className="pt-3 mt-2 border-t border-border flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center text-sm font-medium border border-border rounded-md py-2"
                >
                  {t("cms.header.login")}
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center text-sm font-medium bg-primary text-primary-foreground rounded-md py-2"
                >
                  {t("cms.header.register")}
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}

function MenuLink({
  to,
  icon,
  children,
  onClick,
}: {
  to: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="am-item"
    >
      {icon}
      <span className="am-word">{children}</span>
    </Link>
  );
}
