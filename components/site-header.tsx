"use client";

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, LogOut, Menu, MessageCircle, Moon, Search, Settings, Sun, UserRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import { LanguageSwitcher } from '@/components/language-switcher';
import { useLanguage } from '@/components/language-provider';
import { WhatsAppSupport } from '@/components/whatsapp-support';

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

const navLabelsBn: Record<string, string> = {
  Home: "হোম",
  Courses: "কোর্স",
  Books: "বই",
  Resources: "রিসোর্স",
  "AI Tutor": "এআই সহায়ক",
  About: "আমাদের সম্পর্কে",
}

export function SiteHeader({ logoUrl = "" }: { logoUrl?: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ name: string; email: string; role: "STUDENT" | "ADMIN"; profileImage?: string | null } | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [themeReady, setThemeReady] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const pathname = usePathname();
  const { t, language } = useLanguage();
  const navItems = [
    { href: '/', key: 'nav.home' as const, label: 'Home' },
    { href: '/courses', key: 'nav.explore' as const, label: 'Courses' },
    { href: '/books', key: 'nav.explore' as const, label: 'Books' },
    { href: '/live-updates', key: 'nav.explore' as const, label: 'Resources' },
    ...(currentUser?.role === "ADMIN"
      ? [{ href: "/admin", key: "nav.admin" as const }]
      : currentUser?.role === "STUDENT"
        ? [{ href: "/dashboard/my-courses", key: "nav.learning" as const }]
        : []),
    { href: "/assistant", key: "nav.assistant" as const, label: "AI Tutor" },
    { href: "/about", key: "nav.aboutUs" as const, label: "About" },
  ];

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
    <header className="site-header sticky top-0 z-50 border-b border-white/70 shadow-[0_1px_0_rgba(15,23,42,0.03)] backdrop-blur-2xl">
      <div className="mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-[82px] items-center justify-between gap-4 max-[430px]:min-h-[68px] max-[430px]:gap-2">
          <Link href="/" aria-label={t("nav.home")} className="flex min-w-0 shrink items-center gap-3 max-[430px]:gap-2">
            {logoUrl ? <Image src={logoUrl} alt="" aria-hidden="true" width={58} height={58} className="h-[58px] w-[58px] shrink-0 rounded-xl object-contain max-[430px]:h-10 max-[430px]:w-10" /> : <Image src="/economics-studies-mark.svg" alt="" aria-hidden="true" width={64} height={56} className="h-14 w-16 shrink-0 object-contain max-[430px]:h-10 max-[430px]:w-12" />}
            <span className="min-w-0 border-l border-white/35 pl-3 max-[380px]:hidden">
              <span className="block truncate font-serif text-[24px] font-bold leading-tight tracking-tight text-white max-[430px]:text-sm">Economics Studies</span>
              <span className="mt-1 block text-[11px] font-medium tracking-wide text-slate-300 max-[430px]:text-[9px]">{language === "bn" ? "অর্থনীতি শিখুন · চিন্তার দিগন্ত ছাড়িয়ে" : "Learn Economics · Think Beyond"}</span>
            </span>
          </Link>

          <nav aria-label={t("nav.main")} className="site-nav hidden items-center gap-1 p-1 xl:flex lg:gap-1.5">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={item.href === "/admin" || item.href.startsWith("/dashboard") ? false : undefined}
                aria-current={pathname === item.href || pathname.startsWith(`${item.href}/`) ? 'page' : undefined}
                className={`rounded-xl px-2 py-2.5 text-xs font-semibold transition lg:px-4 lg:text-sm ${pathname === item.href || pathname.startsWith(`${item.href}/`) ? 'bg-white/15 text-white shadow-sm' : 'text-slate-200 hover:bg-white/10 hover:text-white'}`}
              >
                {language === "bn" ? navLabelsBn[item.label ?? ""] ?? t(item.key) : item.label ?? t(item.key)}
              </Link>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3 max-[430px]:gap-1">
            <Link href="/courses#course-catalog" aria-label={t("catalog.search")} className="hidden h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white transition hover:bg-white/10 xl:inline-flex"><Search className="h-5 w-5" /></Link>
            <WhatsAppSupport />
            <button
              type="button"
              aria-label={themeReady && resolvedTheme === "dark" ? t("theme.switchToLight") : t("theme.switchToDark")}
              aria-pressed={themeReady && resolvedTheme === "dark"}
              title={themeReady && resolvedTheme === "dark" ? t("theme.switchToLight") : t("theme.switchToDark")}
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-amber-300 transition hover:bg-white/10 max-[430px]:h-9 max-[430px]:w-9"
            >
              {themeReady && resolvedTheme === "dark" ? <Sun aria-hidden="true" className="h-4 w-4" /> : <Moon aria-hidden="true" className="h-4 w-4" />}
            </button>
            <div className="hidden xl:block"><LanguageSwitcher /></div>
            {currentUser ? <NotificationBell /> : null}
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
                className="relative inline-flex shrink-0 items-center gap-2 overflow-hidden rounded-full border border-white/40 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 max-[430px]:hidden"
              >
                <span>{t("nav.signIn")}</span>
              </Link>
            ) : null}
            {!currentUser && pathname !== "/assistant" ? <Link href="/signup" className="hidden rounded-full bg-[#1555d9] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 sm:inline-flex">{t("footer.createAccount")}</Link> : null}
            <button
              type="button"
              aria-expanded={isOpen}
              aria-label={isOpen ? t("nav.closeMenu") : t("nav.openMenu")}
              onClick={() => setIsOpen((open) => !open)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition hover:bg-white/10 max-[430px]:h-9 max-[430px]:w-9 xl:hidden"
            >
              {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <div className="border-t border-white/10 py-2 xl:hidden">
          <div className="flex items-center justify-between gap-2">
            <LanguageSwitcher />
            <Link
            href="/assistant"
            aria-current={pathname === "/assistant" || pathname.startsWith("/assistant/") ? "page" : undefined}
            className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2.5 text-sm font-bold text-white transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1625]"
          >
            <MessageCircle aria-hidden="true" className="h-4 w-4" />
            {t("nav.assistant")}
            </Link>
          </div>
        </div>

        {isOpen ? (
          <nav aria-label={t("nav.main")} className="max-h-[calc(100dvh-5rem)] space-y-1 overflow-y-auto overscroll-contain border-t border-white/10 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] xl:hidden">
            {navItems.filter((item) => item.href !== "/assistant").map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={item.href === "/admin" || item.href.startsWith("/dashboard") ? false : undefined}
                onClick={() => setIsOpen(false)}
                aria-current={pathname === item.href || pathname.startsWith(`${item.href}/`) ? 'page' : undefined}
                className={`block rounded-xl px-3 py-3 text-sm font-semibold transition ${pathname === item.href || pathname.startsWith(`${item.href}/`) ? 'bg-cyan-50 text-cyan-900' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'}`}
              >
                {language === "bn" ? navLabelsBn[item.label ?? ""] ?? t(item.key) : item.label ?? t(item.key)}
              </Link>
            ))}
            <Link
              href={currentUser?.role === "ADMIN" ? "/admin" : "/dashboard"}
              prefetch={false}
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-950"
            >
              <LayoutDashboard className="h-4 w-4" />{currentUser?.role === "ADMIN" ? t("nav.admin") : t("nav.dashboard")}
            </Link>
            {currentUser ? (
              <div className="mt-2 rounded-2xl border border-slate-200 bg-slate-50 p-2">
                <div className="flex items-center gap-3 px-2 py-2">
                  <Avatar className="h-10 w-10 ring-2 ring-white">
                  {currentUser.profileImage ? <AvatarImage src={currentUser.profileImage} alt={`${currentUser.name} profile picture`} /> : null}
                  <AvatarFallback className="site-brand-gradient text-sm font-black text-white">{getInitials(currentUser.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-slate-950">{currentUser.name}</p>
                    <p className="truncate text-xs text-slate-500">{currentUser.role === "ADMIN" ? t("nav.administrator") : t("nav.student")}</p>
                  </div>
                </div>
                <Link href="/profile" onClick={() => setIsOpen(false)} className="mt-1 flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-sm font-semibold text-slate-700"><UserRound className="h-4 w-4" />{t("nav.profile")}</Link>
                <Link prefetch={false} href={currentUser.role === "ADMIN" ? "/admin" : "/dashboard"} onClick={() => setIsOpen(false)} className="mt-1 flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-sm font-semibold text-slate-700">
                  <Settings className="h-4 w-4" />{currentUser.role === "ADMIN" ? t("nav.admin") : t("nav.dashboard")}
                </Link>
                <button type="button" onClick={() => void handleLogout()} disabled={loggingOut} className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-700">
                  <LogOut className="h-4 w-4" />{loggingOut ? t("nav.signingOut") : t("nav.signOut")}
                </button>
              </div>
            ) : !currentUser && pathname !== "/assistant" ? (
              <Link href="/login" onClick={() => setIsOpen(false)} className="mt-2 block rounded-xl bg-slate-950 px-3 py-3 text-sm font-semibold text-white">{t("nav.signIn")}</Link>
            ) : null}
          </nav>
        ) : null}
      </div>
    </header>
  );
}
