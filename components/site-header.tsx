"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, LayoutDashboard, LogOut, Menu, Moon, Sun, UserRound } from 'lucide-react';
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
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

const publicNavItems = [
  { href: '/', key: 'nav.home' as const },
  { href: '/courses', key: 'nav.explore' as const },
  { href: '/books', key: 'nav.books' as const },
  { href: '/assistant', key: 'nav.assistant' as const },
  { href: '/about', key: 'nav.aboutUs' as const },
];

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
      ? [{ href: "/admin", key: "nav.admin" as const }]
      : currentUser?.role === "STUDENT"
        ? [{ href: "/dashboard/my-courses", key: "nav.learning" as const }]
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
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-[68px] items-center justify-between gap-3 max-[430px]:gap-2">
          <SiteBrand logoUrl={logoUrl} variant="header" />

          {renderNavigation("site-nav site-nav--wide hidden xl:flex")}

          <div className="flex shrink-0 items-center gap-2 sm:gap-3 max-[430px]:gap-1">
            <span className="hidden md:inline-flex"><LanguageSwitcher /></span>
            <span className="hidden xl:inline-flex"><WhatsAppSupport /></span>
            <button
              type="button"
              aria-label={themeReady && resolvedTheme === "dark" ? t("theme.switchToLight") : t("theme.switchToDark")}
              aria-pressed={themeReady && resolvedTheme === "dark"}
              title={themeReady && resolvedTheme === "dark" ? t("theme.switchToLight") : t("theme.switchToDark")}
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 max-[430px]:h-9 max-[430px]:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              {themeReady && resolvedTheme === "dark" ? <Sun aria-hidden="true" className="h-4 w-4" /> : <Moon aria-hidden="true" className="h-4 w-4" />}
            </button>
            {currentUser ? <span className="hidden md:inline-flex"><NotificationBell /></span> : null}
            {currentUser ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="hidden items-center gap-2 rounded-full border border-slate-200/90 bg-white p-1 pr-2 text-left shadow-sm transition hover:border-cyan-300 hover:shadow-md sm:flex" aria-label={t("nav.profileMenu")}>
                    <Avatar className={`h-9 w-9 ring-2 ${currentUser.role === "ADMIN" ? "ring-violet-200" : "ring-cyan-200"}`}>
                      {currentUser.profileImage ? <AvatarImage src={currentUser.profileImage} alt={`${currentUser.name} profile picture`} /> : null}
                      <AvatarFallback className="site-brand-gradient text-xs font-black text-white">
                        {getInitials(currentUser.name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="max-w-28">
                      <span className="block truncate text-xs font-black leading-tight text-slate-900">{currentUser.name}</span>
                    <span className={`mt-0.5 block text-[9px] font-bold uppercase tracking-[0.14em] ${currentUser.role === "ADMIN" ? "text-violet-600" : "text-cyan-700"}`}>{currentUser.role === "ADMIN" ? t("nav.administrator") : t("nav.student")}</span>
                    </span>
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
                    <Link prefetch={false} href={currentUser.role === "ADMIN" ? "/admin" : "/dashboard"}><LayoutDashboard />{currentUser.role === "ADMIN" ? t("nav.admin") : t("nav.studentDashboard")}</Link>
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
            {!currentUser && pathname !== "/assistant" ? (
              <Link
                href="/login"
                data-ripple
                className="site-header__login site-brand-gradient relative hidden shrink-0 items-center gap-2 rounded-full px-3 py-2 text-sm font-bold text-white transition hover:-translate-y-0.5 xl:inline-flex"
              >
                <span>{t("nav.signIn")}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : null}
            <Sheet open={isOpen} onOpenChange={setIsOpen}>
              <SheetTrigger asChild>
                <button type="button" aria-label={t("nav.openMenu")} className="site-header__menu-button inline-flex h-10 w-10 items-center justify-center rounded-xl border text-current transition hover:bg-white/10 lg:hidden">
                  <Menu aria-hidden="true" className="h-5 w-5" />
                </button>
              </SheetTrigger>
              <SheetContent side="right" className="site-header__drawer w-[min(88vw,390px)] overflow-y-auto border-l border-amber-500/20 bg-[#09192a] p-0 text-white sm:max-w-sm">
                <SheetHeader className="border-b border-white/10 px-6 py-6 pr-14 text-left">
                  <SheetTitle className="text-white">Economics Studies</SheetTitle>
                  <SheetDescription className="text-slate-300">{language === "bn" ? "অর্থনীতি শিখুন • চিন্তার দিগন্ত ছাড়িয়ে ভাবুন" : "Learn Economics • Think Beyond"}</SheetDescription>
                </SheetHeader>
                <div className="space-y-1 px-4 py-5">
                  {navItems.map((item) => {
                    const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));
                    return <Link key={item.href} href={item.href} prefetch={item.href === "/admin" || item.href.startsWith("/dashboard") ? false : undefined} onClick={() => setIsOpen(false)} aria-current={active ? "page" : undefined} className={`site-header__drawer-link ${active ? "is-active" : ""}`}><span>{t(item.key)}</span><ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>;
                  })}
                  {currentUser ? <>
                    <Link href="/profile" onClick={() => setIsOpen(false)} className="site-header__drawer-link"><span>{t("nav.profile")}</span><UserRound aria-hidden="true" className="h-4 w-4" /></Link>
                    <button type="button" disabled={loggingOut} onClick={() => void handleLogout()} className="site-header__drawer-link w-full text-left text-rose-200"><span>{loggingOut ? t("nav.signingOut") : t("nav.signOut")}</span><ArrowRight aria-hidden="true" className="h-4 w-4" /></button>
                  </> : <div className="grid grid-cols-2 gap-2 pt-4">
                    <Link href="/login" onClick={() => setIsOpen(false)} className="site-header__drawer-auth">{t("nav.signIn")}</Link>
                    <Link href="/signup" onClick={() => setIsOpen(false)} className="site-header__drawer-auth site-header__drawer-auth--gold">{t("nav.signUp")}</Link>
                  </div>}
                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-5">
                    <LanguageSwitcher />
                    <button type="button" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} aria-label={resolvedTheme === "dark" ? t("theme.switchToLight") : t("theme.switchToDark")} className="site-header__drawer-theme">{resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}<span>{resolvedTheme === "dark" ? t("theme.switchToLight") : t("theme.switchToDark")}</span></button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {renderNavigation("site-nav site-nav--row hidden lg:flex xl:hidden")}
        {!currentUser && pathname !== "/assistant" ? <Link href="/login" className="site-header__mobile-login hidden sm:inline-flex lg:hidden">{t("nav.signIn")}</Link> : null}
      </div>
    </header>
  );
}
