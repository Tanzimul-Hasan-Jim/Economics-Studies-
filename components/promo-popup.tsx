'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from "@/components/language-provider"

const STORAGE_KEY = 'economics-promo-dismissed';

export function PromoPopup() {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const timestamp = stored ? Number(stored) : 0;
    const now = Date.now();

    if (!stored || now - timestamp > 1000 * 60 * 60 * 24) {
      const timer = window.setTimeout(() => setOpen(true), 900);
      return () => window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  function dismiss() {
    setOpen(false);
    window.localStorage.setItem(STORAGE_KEY, String(Date.now()));
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={t("promo.aria")}>
      <div className="relative w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200">
        <button aria-label={t("promo.close")} className="absolute right-4 top-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/80 text-slate-600 shadow-sm transition hover:bg-white" onClick={dismiss}>
          <X className="h-4 w-4" />
        </button>
        <Image src="/placeholder.jpg" alt={t("promo.aria")} width={1280} height={600} sizes="(max-width: 768px) 100vw, 800px" className="h-52 w-full object-cover" />
        <div className="space-y-4 p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-600">{t("promo.limited")}</p>
          <h3 className="text-2xl font-black text-slate-900">{t("promo.title")}</h3>
          <p className="text-sm text-slate-600">{t("promo.description")}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/courses" className="inline-flex items-center rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800">{t("promo.claim")}</Link>
            <button type="button" className="inline-flex items-center rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50" onClick={dismiss}>{t("promo.later")}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
