"use client";

import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import { useLanguage } from '@/components/language-provider';

const footerLinks = [
  ['footer.courses', '/courses'],
  ['footer.students', '/dashboard'],
  ['footer.adminSignIn', '/admin'],
  ['footer.studentSignIn', '/login'],
];

export function SiteFooter({ logoUrl = "" }: { logoUrl?: string }) {
  const { t } = useLanguage();
  return (
    <footer className="site-footer relative mt-8 overflow-hidden border-t border-slate-800 bg-[#101a2e] text-slate-200 dark:bg-[#0b1020]">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-7 sm:px-6 lg:grid-cols-[1.3fr_0.7fr_0.7fr_0.8fr] lg:px-8">
        <div className="max-w-sm">
          <div className="mb-2 flex items-center gap-2.5">
            {logoUrl ? <Image src={logoUrl} alt="Economics Studies" width={44} height={44} className="h-10 w-10 shrink-0 object-contain" /> : <>
              <span className="site-brand-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"><BookOpen className="h-5 w-5" /></span>
              <span className="text-lg font-black tracking-tight text-white">Economics Studies</span>
            </>}
          </div>
          <p className="text-xs leading-5 text-slate-400">{t("footer.tagline")}</p>
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]" />
            {t("footer.pace")}
          </div>
          <Link href="/courses" className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-200 transition hover:text-white">
            {t("footer.explorePaths")} <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div>
          <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">{t("footer.explore")}</h3>
          <ul className="space-y-2 text-xs text-slate-300">
            {footerLinks.map(([label, href]) => (
              <li key={href}><Link href={href} className="transition hover:text-white">{t(label as "footer.courses")}</Link></li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">{t("footer.learning")}</h3>
          <ul className="space-y-2 text-xs text-slate-300">
            <li><Link href="/dashboard/my-courses" className="transition hover:text-white">{t("footer.profileCourses")}</Link></li>
            <li><Link href="/dashboard/assignments" className="transition hover:text-white">{t("footer.assignments")}</Link></li>
            <li><Link href="/dashboard" className="transition hover:text-white">Student dashboard</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">{t("footer.account")}</h3>
          <ul className="space-y-2 text-xs text-slate-300">
            <li><Link href="/login" className="transition hover:text-white">Student sign in</Link></li>
            <li><Link href="/signup" className="transition hover:text-white">{t("footer.createAccount")}</Link></li>
            <li><Link href="/login?role=ADMIN" className="transition hover:text-white">Admin sign in</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-3">
        <div className="mx-auto flex max-w-7xl flex-col gap-1.5 px-4 text-[10px] text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>© 2026 Economics Studies. All rights reserved.</span>
          <span>{t("footer.pace")}</span>
          <span>Developer: Md Tanzimul Hasan</span>
        </div>
      </div>
    </footer>
  );
}
