"use client"

import { Printer } from "lucide-react"
import Image from "next/image"
import { useLanguage } from "@/components/language-provider"

export function PrintCertificate({
  studentName,
  courseTitle,
  issuedDate,
}: {
  studentName: string
  courseTitle: string
  issuedDate: string
}) {
  const { t } = useLanguage()
  return (
    <div className="mx-auto mt-6 max-w-4xl">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-cyan-800">{t("certificate.achievement")}</p>
          <h1 className="text-2xl font-black text-slate-950">{t("certificate.title")}</h1>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <Printer className="h-4 w-4" /> {t("certificate.print")}
        </button>
      </div>
      <article className="certificate relative overflow-hidden border-[10px] border-slate-950 bg-white p-6 shadow-2xl sm:p-10">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-cyan-100 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-violet-100 blur-3xl" />
        <div className="relative border border-cyan-700/30 p-7 text-center sm:p-12">
          <div className="mx-auto flex h-16 w-16 items-center justify-center"><Image src="/economics-studies-mark-light.svg" alt="Economics Studies" width={64} height={54} unoptimized className="h-14 w-16 object-contain" /></div>
          <p className="mt-7 text-xs font-bold uppercase tracking-[0.38em] text-cyan-800">Economics Studies</p>
          <h2 className="mt-5 font-serif text-4xl font-black tracking-wide text-slate-950 sm:text-6xl">{t("certificate.heading")}</h2>
          <p className="mt-2 text-sm font-semibold uppercase tracking-[0.25em] text-slate-500">{t("certificate.completion")}</p>
          <p className="mt-9 text-sm text-slate-600">{t("certificate.presented")}</p>
          <p className="mx-auto mt-3 max-w-2xl break-words border-b border-slate-300 pb-3 text-3xl font-bold text-slate-950 sm:text-4xl">{studentName}</p>
          <p className="mt-7 text-sm text-slate-600">{t("certificate.completed")}</p>
          <p className="mx-auto mt-3 max-w-2xl text-2xl font-bold text-cyan-900 sm:text-3xl">{courseTitle}</p>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-6 text-slate-600">{t("certificate.recognition")}</p>
          <div className="mt-12 flex flex-col items-center justify-between gap-8 sm:flex-row sm:px-10">
            <div className="min-w-40 border-t border-slate-400 pt-2 text-center text-xs font-semibold text-slate-600">Economics Studies</div>
            <div className="min-w-40 border-t border-slate-400 pt-2 text-center text-xs font-semibold text-slate-600">{issuedDate}</div>
          </div>
        </div>
      </article>
    </div>
  )
}
