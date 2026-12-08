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
        <span className="site-brand__name">Economics Studies</span>
        {showTagline ? <span className="site-brand__tagline">{language === "bn" ? "\u0985\u09b0\u09cd\u09a5\u09a8\u09c0\u09a4\u09bf \u09b6\u09bf\u0996\u09c1\u09a8 \u2022 \u099a\u09bf\u09a8\u09cd\u09a4\u09be\u09b0 \u09a6\u09bf\u0997\u09a8\u09cd\u09a4 \u099b\u09be\u09dc\u09bf\u09df\u09c7 \u09ad\u09be\u09ac\u09c1\u09a8" : "Learn Economics \u2022 Think Beyond"}</span> : null}
      </span>
    </Link>
  )
}
