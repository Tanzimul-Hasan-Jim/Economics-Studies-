"use client"

import Image from "next/image"
import { useEffect, useState } from "react"
import { ExternalLink, Play, UsersRound, Youtube } from "lucide-react"

import { useLanguage } from "@/components/language-provider"

type Video = { videoId: string; title: string; publishedAt: string | null; thumbnailUrl: string }
type Channel = { id: string; url: string; channelId: string | null; name: string; handle: string; description: string; avatarUrl: string | null; subscriberCount: number | null; videoCount: number | null; videos: Video[]; lastSyncedAt: string | null }

export function YoutubeCommunitySection() {
  const { language, t } = useLanguage()
  const [channels, setChannels] = useState<Channel[]>([])
  const [studentCount, setStudentCount] = useState<number | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    fetch("/api/youtube-community", { signal: controller.signal })
      .then(async (response) => response.ok ? await response.json() as { channels?: Channel[]; studentCount?: number } : null)
      .then((data) => {
        setChannels(data?.channels ?? [])
        setStudentCount(typeof data?.studentCount === "number" ? data.studentCount : null)
      })
      .catch(() => { if (!controller.signal.aborted) setChannels([]) })
      .finally(() => { if (!controller.signal.aborted) setLoaded(true) })
    return () => controller.abort()
  }, [])

  if (!loaded || channels.length === 0) return null
  const number = (value: number) => new Intl.NumberFormat(language === "bn" ? "bn-BD" : "en-BD").format(value)

  return (
    <section aria-labelledby="youtube-community-heading" className="mt-12 border-t border-slate-200 pt-8 dark:border-slate-800">
      <div className="mb-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-700 dark:text-red-300">{t("youtube.communityEyebrow")}</p>
          <h2 id="youtube-community-heading" className="mt-1 text-2xl font-black tracking-tight text-[#071B36] dark:text-white">{t("youtube.communityTitle")}</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{t("youtube.communityDescription")}</p>
        </div>
      </div>
      <div className={channels.length === 1 ? "space-y-5" : "grid gap-5 md:grid-cols-2 xl:grid-cols-3"}>
        {channels.map((channel, channelIndex) => {
          const videosHref = channel.handle ? `https://www.youtube.com/${channel.handle}/videos` : `${channel.url.replace(/\/$/, "")}/videos`
          return (
            <article key={channel.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-4 bg-[#0B1929] p-4 text-white sm:p-5">
                <div className="flex min-w-0 items-center gap-3">
                  {channel.avatarUrl ? <Image src={channel.avatarUrl} alt="" width={56} height={56} className="h-14 w-14 rounded-full border border-white/20 object-cover" /> : <div aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-white/20 bg-white/10"><Youtube className="h-7 w-7 text-red-400" /></div>}
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-bold">{channel.name}</h3>
                    <p className="truncate text-sm text-slate-300">{channel.handle || channel.url}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                      {channel.subscriberCount !== null ? <span className="inline-flex items-center gap-1.5"><Youtube aria-hidden="true" className="h-3.5 w-3.5 text-red-400" /><span className="font-semibold tabular-nums text-white">{number(channel.subscriberCount)}</span> {t("youtube.subscribers")}</span> : null}
                      {channelIndex === 0 && studentCount !== null ? <span className="inline-flex items-center gap-1.5"><UsersRound aria-hidden="true" className="h-3.5 w-3.5 text-[#D4AF57]" /><span className="font-semibold tabular-nums text-white">{number(studentCount)}</span> {t("youtube.registeredStudents")}</span> : null}
                      {channel.videoCount !== null ? <span>{number(channel.videoCount)} {t("youtube.videoCount")}</span> : null}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a href={channel.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#D92332] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#b91c2a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57]">
                    <Youtube aria-hidden="true" className="h-4 w-4" />{t("youtube.subscribe")}
                  </a>
                  <a href={videosHref} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-1 rounded-full border border-[#D4AF57] bg-white/5 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57]">
                    {t("youtube.exploreVideos")}<ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
              {channel.videos.length ? (
                <div className="p-4 sm:p-5">
                  <h4 className="mb-3 font-bold text-[#071B36] dark:text-white">{t("youtube.demoLessons")}</h4>
                  <div id="youtube-demo-lessons" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {channel.videos.slice(0, 6).map((video) => (
                      <a key={video.videoId} href={`https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}`} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-xl border border-slate-200 bg-[#F8F7F4] transition hover:border-[#D4AF57] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57] dark:border-slate-700 dark:bg-slate-800">
                        <div className="relative aspect-video bg-slate-200 dark:bg-slate-700">
                          <Image src={video.thumbnailUrl} alt="" fill sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 30vw" className="object-cover" />
                          <span aria-hidden="true" className="absolute inset-0 grid place-items-center bg-black/10 transition group-hover:bg-black/25"><span className="grid h-10 w-10 place-items-center rounded-full bg-[#D92332] text-white"><Play className="ml-0.5 h-4 w-4 fill-current" /></span></span>
                        </div>
                        <p className="line-clamp-2 min-h-12 p-3 text-sm font-semibold leading-5 text-slate-900 dark:text-slate-100">{video.title}</p>
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
            </article>
          )
        })}
      </div>
    </section>
  )
}
