"use client"

import Image from "next/image"
import Link from "next/link"

import { useLanguage } from "@/components/language-provider"

type SiteBrandProps = {
  logoUrl?: string
  variant?: "header" | "footer"
  showTagline?: boolean
}

export function SiteBrand({ logoUrl = "", variant = "header", showTagline = true }: SiteBrandProps) {
  const { language, t } = useLanguage()

  return (
    <Link href="/" aria-label={t("nav.home")} className={`site-brand site-brand--${variant}`}>
      <span className="site-brand__mark" aria-hidden="true">
        {logoUrl ? (
          <Image src={logoUrl} alt="" fill sizes={variant === "header" ? "56px" : "44px"} unoptimized className="site-brand__custom-image" />
        ) : (
          <>
            <Image src="/economics-studies-mark-light.svg" alt="" width={56} height={48} unoptimized className="site-brand__symbol site-brand__symbol--light" />
            <Image src="/economics-studies-mark-dark.svg" alt="" width={56} height={48} unoptimized className="site-brand__symbol site-brand__symbol--dark" />
          </>
        )}
      </span>
      <span className="site-brand__copy">
        <span className="site-brand__name">Economics Studies</span>
        {showTagline ? <span className="site-brand__tagline">{language === "bn" ? "অর্থনীতি শিখুন • চিন্তার দিগন্ত ছাড়িয়ে ভাবুন" : "Learn Economics • Think Beyond"}</span> : null}
      </span>
    </Link>
  )
}
