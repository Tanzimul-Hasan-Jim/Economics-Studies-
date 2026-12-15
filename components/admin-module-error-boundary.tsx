"use client"

import { Component, type ErrorInfo, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { useLanguage } from "@/components/language-provider"

type BoundaryProps = {
  children: ReactNode
  title: string
  message: string
  retryLabel: string
}

type BoundaryState = { error: boolean }

class Boundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: false }

  static getDerivedStateFromError(): BoundaryState {
    return { error: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep the actual diagnostic in browser tooling while showing a safe UI.
    console.error("Admin module render failed", error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return <section role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 p-5 text-rose-950 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-100">
        <h2 className="text-lg font-bold">{this.props.title}</h2>
        <p className="mt-2 text-sm">{this.props.message}</p>
        <Button type="button" variant="outline" className="mt-4" onClick={() => this.setState({ error: false })}>{this.props.retryLabel}</Button>
      </section>
    }
    return this.props.children
  }
}

export function AdminModuleErrorBoundary({ children }: { children: ReactNode }) {
  const { language } = useLanguage()
  const bengali = language === "bn"
  return <Boundary
    title={bengali ? "এই অ্যাডমিন অংশটি দেখানো যাচ্ছে না" : "This admin section could not be displayed"}
    message={bengali ? "অন্য অ্যাডমিন অংশগুলো ব্যবহার করা যাবে। এই অংশটি আবার লোড করে দেখুন।" : "The rest of the Admin Panel is still available. Try loading this section again."}
    retryLabel={bengali ? "আবার চেষ্টা করুন" : "Retry section"}
  >{children}</Boundary>
}
