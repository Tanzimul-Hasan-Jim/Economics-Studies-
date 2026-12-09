"use client"

import { useRouter } from "next/navigation"
import { ArrowRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/components/language-provider"

export function EnrollButton({ courseId, enrollmentOpen = true }: { courseId: string; enrollmentOpen?: boolean }) {
  const router = useRouter()
  const { t } = useLanguage()

  return (
    <div>
      <Button disabled={!enrollmentOpen} onClick={() => router.push(`/courses/${courseId}/enroll`)} className="rounded-full bg-cyan-300 text-slate-950 hover:bg-cyan-200 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500">
        {enrollmentOpen ? <>{t("enrollment.pay")} <ArrowRight className="ml-2 h-4 w-4" /></> : t("enrollment.closed")}
      </Button>
    </div>
  )
}
