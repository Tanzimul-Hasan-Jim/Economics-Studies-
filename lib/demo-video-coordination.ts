"use client"

type DemoVideo = HTMLVideoElement | HTMLIFrameElement

type YouTubeMessage = { event?: string; info?: number | { playerState?: number }; id?: number }

let activeDemoVideo: DemoVideo | null = null
const demoVideos = new Set<DemoVideo>()

function sendYouTubeCommand(frame: HTMLIFrameElement, command: "playVideo" | "pauseVideo") {
  const origin = new URL(frame.src).origin
  frame.contentWindow?.postMessage(JSON.stringify({ event: "command", func: command, args: [] }), origin)
}

function pauseDemoVideo(video: DemoVideo) {
  if (video.tagName === "VIDEO") {
    const htmlVideo = video as HTMLVideoElement
    htmlVideo.pause()
  } else {
    sendYouTubeCommand(video as HTMLIFrameElement, "pauseVideo")
  }
}

export function registerDemoVideo(video: DemoVideo) {
  demoVideos.add(video)
  return () => {
    demoVideos.delete(video)
    if (activeDemoVideo === video) activeDemoVideo = null
  }
}

export function markDemoVideoPlaying(video: DemoVideo) {
  for (const other of demoVideos) {
    if (other !== video) pauseDemoVideo(other)
  }
  activeDemoVideo = video
}

export function pauseActiveDemoVideo() {
  if (activeDemoVideo) pauseDemoVideo(activeDemoVideo)
  activeDemoVideo = null
}

export function isActiveDemoVideo(video: DemoVideo) {
  return activeDemoVideo === video
}

export function onDemoVideoMessage(event: MessageEvent) {
  if (event.origin !== "https://www.youtube-nocookie.com" && event.origin !== "https://www.youtube.com") return
  if (typeof event.data !== "string") return
  let message: YouTubeMessage
  try {
    message = JSON.parse(event.data) as YouTubeMessage
  } catch {
    return
  }
  const state = message.event === "onStateChange" && typeof message.info === "number"
    ? message.info
    : message.event === "infoDelivery" && typeof message.info === "object" && message.info !== null
      ? message.info.playerState
      : undefined
  if (state !== 1) return
  const frame = [...demoVideos].find((video) => video.tagName === "IFRAME" && (video as HTMLIFrameElement).contentWindow === event.source)
  if (frame) markDemoVideoPlaying(frame)
}
