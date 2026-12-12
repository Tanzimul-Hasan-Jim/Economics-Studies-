"use client"

import Image from "next/image"
import Link from "next/link"

import { useLanguage } from "@/components/language-provider"

type SiteBrandProps = {
  logoUrl?: string
  variant?: "header" | "footer"
  showTagline?: boolean
  brandName?: string
}

export function SiteBrand({ logoUrl = "", variant = "header", showTagline = true, brandName = "Economics Studies" }: SiteBrandProps) {
  const { t } = useLanguage()

  return (
    <Link href="/about" aria-label={t("nav.home")} className={`site-brand site-brand--${variant}`}>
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
        <span className="site-brand__name">{brandName}</span>
        {showTagline ? <span className="site-brand__tagline"><span className="site-brand__tagline-text">Learn Economics • Think Beyond</span></span> : null}
      </span>
    </Link>
  )
}
