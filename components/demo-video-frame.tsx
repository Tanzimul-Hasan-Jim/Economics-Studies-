"use client"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { Play } from "lucide-react"
import type { ManagedCourse } from "@/lib/course-store"
import { CourseArtwork } from "@/components/course-artwork"
import { useLanguage } from "@/components/language-provider"
import { isActiveDemoVideo, onDemoVideoMessage, pauseActiveDemoVideo, registerDemoVideo } from "@/lib/demo-video-coordination"

export function CourseDemoThumbnail({ videoId, course, className = "" }: { videoId?: string; course: Pick<ManagedCourse, "title" | "category" | "image" | "artworkVersion">; className?: string }) {
  const [thumbnailFailed, setThumbnailFailed] = useState(false)
  const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : ""
  return <div className={`relative h-full w-full overflow-hidden bg-slate-950 ${className}`}>
    <CourseArtwork course={course} className="absolute inset-0 h-full w-full" />
    {thumbnailUrl && !thumbnailFailed ? <Image src={thumbnailUrl} alt="" aria-hidden="true" fill unoptimized sizes="(max-width: 768px) 100vw, 50vw" onError={() => setThumbnailFailed(true)} className="absolute inset-0 h-full w-full object-cover" /> : null}
  </div>
}

export function DemoVideoFrame({ src, title, playLabel, course }: { src: string; title: string; playLabel?: string; course: Pick<ManagedCourse, "title" | "category" | "image" | "artworkVersion"> }) {
  const { t } = useLanguage()
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playbackError, setPlaybackError] = useState(false)
  const [thumbnailFailed, setThumbnailFailed] = useState(false)
  const videoId = src.match(/\/embed\/([\w-]{11})/)?.[1]
  const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : ""
  const playbackSrc = `${src}${src.includes("?") ? "&" : "?"}autoplay=1`

  function attachYouTubeStateListener() {
    const frame = frameRef.current
    if (!frame?.contentWindow) return
    const origin = new URL(frame.src).origin
    frame.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), origin)
    frame.contentWindow.postMessage(JSON.stringify({ event: "command", func: "addEventListener", args: ["onStateChange"] }), origin)
    frame.contentWindow.postMessage(JSON.stringify({ event: "command", func: "addEventListener", args: ["onError"] }), origin)
  }
  useEffect(() => {
    const frame = frameRef.current
    if (!frame || !isPlaying) return
    const unregister = registerDemoVideo(frame)
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && isActiveDemoVideo(frame)) {
        pauseActiveDemoVideo()
      }
    }, { threshold: 0.15 })
    observer.observe(frame)
    const listener = (event: MessageEvent) => {
      if ((event.origin === "https://www.youtube-nocookie.com" || event.origin === "https://www.youtube.com") && event.source === frame.contentWindow && typeof event.data === "string") {
        try {
          const message = JSON.parse(event.data) as { event?: string }
          if (message.event === "onError") setPlaybackError(true)
        } catch { /* The YouTube player can also send non-JSON window messages. */ }
      }
      onDemoVideoMessage(event)
    }
    window.addEventListener("message", listener)
    return () => { observer.disconnect(); unregister(); window.removeEventListener("message", listener) }
  }, [src, isPlaying])

  if (isPlaying && playbackError) return <div role="alert" className="flex h-full w-full flex-col items-center justify-center gap-3 bg-slate-950 p-6 text-center text-white"><p>{t("course.videoUnavailable")}</p><button type="button" onClick={() => { setPlaybackError(false); setIsPlaying(false) }} className="rounded-lg border border-white/40 px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57]">{t("course.videoTryAgain")}</button></div>

  if (isPlaying) return <iframe ref={frameRef} onLoad={attachYouTubeStateListener} className="h-full w-full" src={playbackSrc} title={title} allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />

  return <button type="button" onClick={() => { setPlaybackError(false); setIsPlaying(true) }} aria-label={playLabel ?? title} className="group relative block h-full w-full overflow-hidden bg-slate-950 text-left">
    <CourseArtwork course={course} className="absolute inset-0 h-full w-full" />
    {thumbnailUrl && !thumbnailFailed ? <Image src={thumbnailUrl} alt="" aria-hidden="true" fill unoptimized sizes="(max-width: 768px) 100vw, 50vw" onError={() => setThumbnailFailed(true)} className="absolute inset-0 h-full w-full object-cover" /> : null}
    <span className="absolute inset-0 bg-slate-950/30 transition group-hover:bg-slate-950/40" />
    <span className="absolute inset-0 flex items-center justify-center"><span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#0B1929] shadow-lg ring-4 ring-white/60 transition group-hover:scale-105"><Play aria-hidden="true" className="ml-0.5 h-5 w-5 fill-current" /></span></span>
  </button>
}
