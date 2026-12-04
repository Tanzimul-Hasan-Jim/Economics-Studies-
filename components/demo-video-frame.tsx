"use client"

import { useEffect, useRef } from "react"
import { isActiveDemoVideo, onDemoVideoMessage, pauseActiveDemoVideo, registerDemoVideo } from "@/lib/demo-video-coordination"

export function DemoVideoFrame({ src, title }: { src: string; title: string }) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  function attachYouTubeStateListener() {
    const frame = frameRef.current
    if (!frame?.contentWindow) return
    const origin = new URL(frame.src).origin
    frame.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), origin)
    frame.contentWindow.postMessage(JSON.stringify({ event: "command", func: "addEventListener", args: ["onStateChange"] }), origin)
  }
  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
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
  }, [src])
  return <iframe ref={frameRef} onLoad={attachYouTubeStateListener} className="h-full w-full" src={src} title={title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
}
