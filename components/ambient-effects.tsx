"use client"

import { useEffect } from "react"

export function AmbientEffects() {
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
    const rippleTargets = "[data-ripple]"

    function addRipples(event: MouseEvent) {
      if (reducedMotion.matches || event.detail === 0 || !(event.target instanceof Element)) return

      const target = event.target.closest<HTMLElement>(rippleTargets)
      if (!target || target.matches(":disabled, [aria-disabled='true']")) return

      const bounds = target.getBoundingClientRect()
      const x = event.clientX - bounds.left
      const y = event.clientY - bounds.top
      const diameter = Math.ceil(Math.hypot(Math.max(x, bounds.width - x), Math.max(y, bounds.height - y)) * 2)
      const ripple = document.createElement("span")
      ripple.className = "click-ripple"
      ripple.style.left = `${x}px`
      ripple.style.top = `${y}px`
      ripple.style.width = `${diameter}px`
      ripple.style.height = `${diameter}px`
      ripple.addEventListener("animationend", () => ripple.remove(), { once: true })
      window.setTimeout(() => ripple.remove(), 650)
      target.append(ripple)
    }

    document.addEventListener("click", addRipples)

    return () => {
      document.removeEventListener("click", addRipples)
    }
  }, [])

  return null
}
