"use client"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { PlayCircle } from "lucide-react"
import type { ManagedCourse } from "@/lib/course-store"
import { CourseArtwork } from "@/components/course-artwork"
import { isActiveDemoVideo, onDemoVideoMessage, pauseActiveDemoVideo, registerDemoVideo } from "@/lib/demo-video-coordination"

export function CourseDemoThumbnail({ videoId, course, className = "" }: { videoId?: string; course: Pick<ManagedCourse, "title" | "category" | "image">; className?: string }) {
  const [thumbnailFailed, setThumbnailFailed] = useState(false)
  const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : ""
  return <div className={`relative h-full w-full overflow-hidden bg-slate-950 ${className}`}>
    <CourseArtwork course={course} className="absolute inset-0 h-full w-full" />
    {thumbnailUrl && !thumbnailFailed ? <Image src={thumbnailUrl} alt="" aria-hidden="true" fill unoptimized sizes="(max-width: 768px) 100vw, 50vw" onError={() => setThumbnailFailed(true)} className="absolute inset-0 h-full w-full object-cover" /> : null}
  </div>
}

export function DemoVideoFrame({ src, title, course }: { src: string; title: string; course: Pick<ManagedCourse, "title" | "category" | "image"> }) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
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
    const listener = (event: MessageEvent) => onDemoVideoMessage(event)
    window.addEventListener("message", listener)
    return () => { observer.disconnect(); unregister(); window.removeEventListener("message", listener) }
  }, [src, isPlaying])

  if (isPlaying) return <iframe ref={frameRef} onLoad={attachYouTubeStateListener} className="h-full w-full" src={playbackSrc} title={title} allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />

  return <button type="button" onClick={() => setIsPlaying(true)} aria-label={`Play ${title}`} className="group relative block h-full w-full overflow-hidden bg-slate-950 text-left">
    <CourseArtwork course={course} className="absolute inset-0 h-full w-full" />
    {thumbnailUrl && !thumbnailFailed ? <Image src={thumbnailUrl} alt="" aria-hidden="true" fill unoptimized sizes="(max-width: 768px) 100vw, 50vw" onError={() => setThumbnailFailed(true)} className="absolute inset-0 h-full w-full object-cover" /> : null}
    <span className="absolute inset-0 bg-slate-950/30 transition group-hover:bg-slate-950/40" />
    <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950/75 px-2.5 py-1 text-[11px] font-bold text-white"><PlayCircle className="h-3.5 w-3.5 text-amber-300" />Free Demo</span>
    <span className="absolute inset-0 flex items-center justify-center"><span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow-lg ring-4 ring-white/65 transition group-hover:scale-105"><PlayCircle className="h-7 w-7" fill="currentColor" /></span></span>
  </button>
}
