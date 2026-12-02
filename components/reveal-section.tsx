"use client"

import { useEffect, useRef, useState, type HTMLAttributes } from "react"

export function RevealSection({ className = "", children, ...props }: HTMLAttributes<HTMLElement>) {
  const sectionRef = useRef<HTMLElement>(null)
  const [ready, setReady] = useState(false)
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return

    const section = sectionRef.current
    if (!section) return

    setReady(true)
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setRevealed(true)
      observer.disconnect()
    }, { threshold: 0.12, rootMargin: "0px 0px -36px 0px" })

    observer.observe(section)
    return () => observer.disconnect()
  }, [])

  const classes = [className, ready && "reveal-ready", revealed && "is-revealed"].filter(Boolean).join(" ")

  return <section ref={sectionRef} className={classes} {...props}>{children}</section>
}
