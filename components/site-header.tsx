"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, BookOpen, GraduationCap, House, Languages, LayoutDashboard, LogOut, Menu, Moon, ShieldCheck, Sparkles, Sun, UserRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import { LanguageSwitcher } from '@/components/language-switcher';
import { useLanguage } from '@/components/language-provider';
import { WhatsAppSupport } from '@/components/whatsapp-support';
import { SiteBrand } from '@/components/site-brand';

import { NotificationBell } from '@/components/notification-bell';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

const publicNavItems = [
  { href: '/about', key: 'nav.home' as const },
  { href: '/courses', key: 'nav.explore' as const },
  { href: '/books', key: 'nav.books' as const },
  { href: '/assistant', key: 'nav.assistant' as const },
];

const drawerNavigationIcons = {
  "/about": House,
  "/courses": GraduationCap,
  "/books": BookOpen,
  "/assistant": Sparkles,
  "/dashboard": LayoutDashboard,
  "/admin": ShieldCheck,
} as const;

export function SiteHeader({ logoUrl = "" }: { logoUrl?: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ name: string; email: string; role: "STUDENT" | "ADMIN"; profileImage?: string | null } | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [themeReady, setThemeReady] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const pathname = usePathname();
  const { language, t } = useLanguage();
  const navItems = [
    ...publicNavItems,
    ...(currentUser?.role === "ADMIN"
      ? [{ href: "/admin", key: "nav.adminPanel" as const }]
      : currentUser?.role === "STUDENT"
        ? [{ href: "/dashboard", key: "nav.learning" as const }]
        : []),
  ];
  const renderNavigation = (className: string) => (
    <nav aria-label={t("nav.main")} className={className}>
      {navItems.map((item) => {
        const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));
        return <Link key={item.href} href={item.href} prefetch={item.href === "/admin" || item.href.startsWith("/dashboard") ? false : undefined} aria-current={active ? "page" : undefined} className={`site-header__nav-link ${active ? "is-active" : ""}`}>{t(item.key)}</Link>;
      })}
    </nav>
  );

  useEffect(() => {
    let active = true
    const refreshSession = () => fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : { authenticated: false })
      .then((result: { authenticated: boolean; user?: { name: string; email: string; role: "STUDENT" | "ADMIN"; profileImage?: string | null } }) => {
        if (!active) return
        setCurrentUser(result.authenticated && result.user ? result.user : null)
      })
      .catch(() => { if (active) setCurrentUser(null) })
    refreshSession()
    const refreshOnFocus = () => { if (document.visibilityState === "visible") refreshSession() }
    const refreshAcrossTabs = (event: StorageEvent) => {
      if (event.key === "economics-session-changed") refreshSession()
    }
    window.addEventListener("profile-picture-updated", refreshSession)
    window.addEventListener("focus", refreshOnFocus)
    document.addEventListener("visibilitychange", refreshOnFocus)
    window.addEventListener("storage", refreshAcrossTabs)
    return () => {
      active = false
      window.removeEventListener("profile-picture-updated", refreshSession)
      window.removeEventListener("focus", refreshOnFocus)
      document.removeEventListener("visibilitychange", refreshOnFocus)
      window.removeEventListener("storage", refreshAcrossTabs)
    }
  }, [pathname]);

  useEffect(() => setThemeReady(true), []);

  // A cached client-side dashboard transition must never leave an admin in a student area.
  useEffect(() => {
    if (currentUser?.role === "ADMIN" && pathname.startsWith("/dashboard")) {
      window.location.replace("/admin")
    } else if (currentUser?.role === "STUDENT" && pathname === "/admin") {
      window.location.replace("/dashboard")
    }
  }, [currentUser?.role, pathname]);

  async function handleLogout() {
    setLoggingOut(true)
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", cache: "no-store", credentials: "same-origin" })
      if (!response.ok) throw new Error("Logout request failed.")
      setCurrentUser(null)
      setIsOpen(false)
      localStorage.setItem("economics-session-changed", String(Date.now()))
      window.location.replace("/")
    } catch {
      setLoggingOut(false)
      toast.error(t("nav.logOutFailed"))
    }
  }

  function getInitials(name: string) {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "U"
  }

  return (
    <header className="site-header sticky top-0 z-50 border-b shadow-sm">
      <div className="site-header__shell mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="site-header__row flex min-h-[68px] items-center justify-between gap-3 max-[430px]:gap-2">
          <SiteBrand logoUrl={logoUrl} variant="header" brandName="BD Economics" />

          {renderNavigation("site-nav site-nav--full")}

          <div className="site-header__actions flex shrink-0 items-center gap-2 max-[430px]:gap-1">
            <span className="site-header__wide-control"><LanguageSwitcher /></span>
            <span className="site-header__support-control"><WhatsAppSupport /></span>
            <button
              type="button"
              aria-label={themeReady && resolvedTheme === "dark" ? t("theme.switchToLight") : t("theme.switchToDark")}
              aria-pressed={themeReady && resolvedTheme === "dark"}
              title={themeReady && resolvedTheme === "dark" ? t("theme.switchToLight") : t("theme.switchToDark")}
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              className="site-header__theme h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              {themeReady && resolvedTheme === "dark" ? <Sun aria-hidden="true" className="h-4 w-4" /> : <Moon aria-hidden="true" className="h-4 w-4" />}
            </button>
            {currentUser ? <span className="site-header__wide-control"><NotificationBell /></span> : null}
            {currentUser ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="site-header__profile rounded-full border border-amber-400/50 bg-white p-0.5 shadow-sm transition hover:border-amber-400 hover:shadow-md" aria-label={t("nav.profileMenu")}>
                    <Avatar className="h-9 w-9">
                      {currentUser.profileImage ? <AvatarImage src={currentUser.profileImage} alt={`${currentUser.name} profile picture`} /> : null}
                      <AvatarFallback className="site-brand-gradient text-xs font-black text-white">
                        {getInitials(currentUser.name)}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={10} className="w-64 rounded-2xl border-slate-200 p-2 shadow-xl shadow-slate-950/10">
                  <DropdownMenuLabel className="px-2 py-2">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-11 w-11 ring-2 ring-cyan-100">
                        {currentUser.profileImage ? <AvatarImage src={currentUser.profileImage} alt={`${currentUser.name} profile picture`} /> : null}
                        <AvatarFallback className="site-brand-gradient text-sm font-black text-white">{getInitials(currentUser.name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-black text-slate-950">{currentUser.name}</p>
                        <p className="truncate text-xs text-slate-500">{currentUser.email}</p>
                      </div>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="rounded-xl px-3 py-2.5 text-slate-700 focus:bg-cyan-50 focus:text-cyan-950">
                    <Link href="/profile"><UserRound />{t("nav.profile")}</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="mt-1 rounded-xl px-3 py-2.5 text-slate-700 focus:bg-cyan-50 focus:text-cyan-950">
                    <Link prefetch={false} href={currentUser.role === "ADMIN" ? "/admin" : "/dashboard"}><LayoutDashboard />{currentUser.role === "ADMIN" ? t("nav.adminPanel") : t("nav.studentDashboard")}</Link>
                  </DropdownMenuItem>
                  {currentUser.role === "STUDENT" ? (
                    <DropdownMenuItem asChild className="rounded-xl px-3 py-2.5 text-slate-700 focus:bg-violet-50 focus:text-violet-950">
                      <Link prefetch={false} href="/dashboard/my-courses"><UserRound />{t("nav.learning")}</Link>
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => void handleLogout()} disabled={loggingOut} className="rounded-xl px-3 py-2.5 text-rose-700 focus:bg-rose-50 focus:text-rose-800">
                    <LogOut />{loggingOut ? t("nav.signingOut") : t("nav.signOut")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              null
            )}
            {!currentUser ? (
              <Link
                href="/login"
                data-ripple
                className="site-header__login relative shrink-0 items-center gap-2 rounded-full px-3 py-2 text-sm font-bold text-white transition hover:-translate-y-0.5"
              >
                <span>{t("nav.signIn")}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : null}
            {!currentUser ? <Link href="/signup" className="site-header__signup shrink-0 rounded-full px-3 py-2 text-sm font-bold transition">{t("nav.signUp")}</Link> : null}
            {currentUser ? (
              <Link
                href={currentUser.role === "ADMIN" ? "/admin" : "/dashboard"}
                prefetch={false}
                aria-label={currentUser.role === "ADMIN" ? t("nav.adminPanel") : t("nav.studentDashboard")}
                title={currentUser.role === "ADMIN" ? t("nav.adminPanel") : t("nav.studentDashboard")}
                className="site-header__mobile-auth site-header__mobile-dashboard"
              >
                <LayoutDashboard aria-hidden="true" className="h-[18px] w-[18px]" />
              </Link>
            ) : (
              <Link href="/login" className="site-header__mobile-auth site-header__mobile-login">{t("nav.mobileLogin")}</Link>
            )}
            <Sheet open={isOpen} onOpenChange={setIsOpen}>
              <SheetTrigger asChild>
                <button type="button" data-interactive={themeReady ? "true" : undefined} aria-label={isOpen ? t("nav.closeMenu") : t("nav.openMenu")} className="site-header__menu-button inline-flex h-10 w-10 items-center justify-center rounded-xl border text-current transition hover:bg-white/10">
                  <Menu aria-hidden="true" className="h-5 w-5" />
                </button>
              </SheetTrigger>
              <SheetContent side="right" aria-describedby="site-drawer-description" overlayClassName="site-header__drawer-overlay" className="site-header__drawer w-[min(92vw,360px)] max-w-[360px] overflow-y-auto border-l p-0">
                <div className="site-header__drawer-layout">
                  <SheetHeader className="site-header__drawer-brand">
                    <div className="site-header__drawer-brand-row">
                      <SiteBrand logoUrl={logoUrl} variant="header" brandName="BD Economics" />
                      <SheetClose type="button" aria-label={t("nav.closeMenu")} className="site-header__drawer-close"><X aria-hidden="true" className="h-4 w-4" /></SheetClose>
                    </div>
                    <SheetTitle className="sr-only">{t("nav.main")}</SheetTitle>
                    <SheetDescription id="site-drawer-description" className="sr-only">{language === "bn" ? "\u0985\u09b0\u09cd\u09a5\u09a8\u09c0\u09a4\u09bf \u09b6\u09bf\u0996\u09c1\u09a8 \u2022 \u099a\u09bf\u09a8\u09cd\u09a4\u09be\u09b0 \u09a6\u09bf\u0997\u09a8\u09cd\u09a4 \u099b\u09be\u09dc\u09bf\u09df\u09c7 \u09ad\u09be\u09ac\u09c1\u09a8" : "Learn Economics \u2022 Think Beyond"}</SheetDescription>
                  </SheetHeader>

                  <div className="site-header__drawer-scroll">
                    {currentUser ? (
                      <section className="site-header__drawer-account" aria-label={t("drawer.account") }>
                        <Avatar className="h-11 w-11 shrink-0 ring-2 ring-[#d4af57]/35">
                          {currentUser.profileImage ? <AvatarImage src={currentUser.profileImage} alt={`${currentUser.name} profile picture`} /> : null}
                          <AvatarFallback className="site-header__drawer-avatar">{getInitials(currentUser.name)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="site-header__drawer-account-title">{t("drawer.welcomeBack")}</p>
                          <p className="site-header__drawer-account-name" title={currentUser.name}>{currentUser.name}</p>
                          <p className="site-header__drawer-account-role">{currentUser.role === "ADMIN" ? t("drawer.adminAccount") : t("drawer.studentAccount")}</p>
                        </div>
                        <NotificationBell />
                      </section>
                    ) : null}

                    <section className="site-header__drawer-section" aria-labelledby="site-drawer-navigation-heading">
                      <h2 id="site-drawer-navigation-heading" className="site-header__drawer-eyebrow">{t("drawer.explore")}</h2>
                      <nav aria-label={t("nav.main")} className="site-header__drawer-nav">
                        {navItems.map((item) => {
                          const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));
                          const Icon = drawerNavigationIcons[item.href as keyof typeof drawerNavigationIcons] ?? House;
                          return <Link key={item.href} href={item.href} prefetch={item.href === "/admin" || item.href.startsWith("/dashboard") ? false : undefined} onClick={() => setIsOpen(false)} aria-current={active ? "page" : undefined} className={`site-header__drawer-link ${active ? "is-active" : ""}`}><Icon aria-hidden="true" className="site-header__drawer-nav-icon" /><span>{t(item.key)}</span></Link>;
                        })}
                      </nav>
                    </section>

                    {!currentUser ? (
                      <section className="site-header__drawer-auth-card" aria-labelledby="site-drawer-auth-heading">
                        <div>
                          <h2 id="site-drawer-auth-heading">{t("drawer.startLearning")}</h2>
                          <p>{t("drawer.learningDescription")}</p>
                        </div>
                        <div className="site-header__drawer-auth-actions">
                          <Link href="/login" onClick={() => setIsOpen(false)} className="site-header__drawer-auth">{t("nav.signIn")}</Link>
                          <Link href="/signup" onClick={() => setIsOpen(false)} className="site-header__drawer-auth site-header__drawer-auth--gold">{t("nav.signUp")}</Link>
                        </div>
                      </section>
                    ) : null}

                    <section className="site-header__drawer-section site-header__drawer-preferences" aria-labelledby="site-drawer-preferences-heading">
                      <h2 id="site-drawer-preferences-heading" className="site-header__drawer-eyebrow">{t("drawer.preferences")}</h2>
                      <div className="site-header__drawer-preference-row">
                        <span className="site-header__drawer-preference-label"><Languages aria-hidden="true" className="h-4 w-4" />{t("language.label")}</span>
                        <span className="site-header__drawer-language"><LanguageSwitcher /></span>
                      </div>
                      <div className="site-header__drawer-preference-row">
                        <span className="site-header__drawer-preference-label"><Sun aria-hidden="true" className="h-4 w-4" />{t("drawer.appearance")}</span>
                        <div className="site-header__drawer-theme-control" role="group" aria-label={t("drawer.appearance")}>
                          <button type="button" aria-label={t("drawer.lightTheme")} aria-pressed={resolvedTheme === "light"} onClick={() => setTheme("light")} className="site-header__drawer-theme-button"><Sun aria-hidden="true" /><span>{t("drawer.lightTheme")}</span></button>
                          <button type="button" aria-label={t("drawer.darkTheme")} aria-pressed={resolvedTheme === "dark"} onClick={() => setTheme("dark")} className="site-header__drawer-theme-button"><Moon aria-hidden="true" /><span>{t("drawer.darkTheme")}</span></button>
                        </div>
                      </div>
                    </section>

                    <section className="site-header__drawer-support" aria-labelledby="site-drawer-support-heading">
                      <h2 id="site-drawer-support-heading" className="sr-only">{t("drawer.needHelp")}</h2>
                      <WhatsAppSupport variant="card" />
                    </section>

                    {currentUser ? (
                      <button type="button" disabled={loggingOut} onClick={() => void handleLogout()} className="site-header__drawer-logout"><LogOut aria-hidden="true" className="h-4 w-4" /><span>{loggingOut ? t("nav.signingOut") : t("nav.signOut")}</span></button>
                    ) : null}
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>

      </div>
    </header>
  );
}
