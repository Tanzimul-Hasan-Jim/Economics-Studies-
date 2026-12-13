"use client"

import Image from "next/image"
import { useEffect, useState } from "react"
import { BookOpen, ExternalLink, Play, UsersRound, Video, Youtube } from "lucide-react"

import { useLanguage } from "@/components/language-provider"

type CommunityVideo = { videoId: string; title: string; publishedAt: string | null; thumbnailUrl: string }
type Channel = {
  id: string
  url: string
  channelId: string | null
  name: string
  handle: string
  description: string
  avatarUrl: string | null
  subscriberCount: number | null
  videoCount: number | null
  videos: CommunityVideo[]
  lastSyncedAt: string | null
}
type CommunityResponse = {
  enabled?: boolean
  statisticsVisibility?: { students: boolean; subscribers: boolean; courses: boolean; videos: boolean }
  studentCount?: number
  courseCount?: number
  channels?: Channel[]
}

function compactNumber(value: number, language: string) {
  return new Intl.NumberFormat(language === "bn" ? "bn-BD" : "en-BD", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value)
}

export function YoutubeCommunitySection() {
  const { language, t } = useLanguage()
  const [data, setData] = useState<CommunityResponse | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetch("/api/youtube-community", { signal: controller.signal })
      .then(async (response) => response.ok ? await response.json() as CommunityResponse : null)
      .then((value) => { if (!controller.signal.aborted) setData(value) })
      .catch(() => { if (!controller.signal.aborted) setData(null) })
    return () => controller.abort()
  }, [])

  const channels = data?.channels ?? []
  if (!data?.enabled || channels.length === 0) return null

  const visibility = data.statisticsVisibility ?? { students: true, subscribers: true, courses: true, videos: true }
  const statisticItems = (channel: Channel) => [
    { key: "students", label: t("youtube.enrolledStudents"), value: typeof data.studentCount === "number" ? compactNumber(data.studentCount, language) : "—", icon: UsersRound, verified: typeof data.studentCount === "number" },
    { key: "subscribers", label: t("youtube.subscribers"), value: channel.subscriberCount === null ? "—" : compactNumber(channel.subscriberCount, language), icon: Youtube, verified: channel.subscriberCount !== null },
    { key: "courses", label: t("youtube.publishedCourses"), value: typeof data.courseCount === "number" ? compactNumber(data.courseCount, language) : "—", icon: BookOpen, verified: typeof data.courseCount === "number" },
    { key: "videos", label: t("youtube.videoCount"), value: channel.videoCount === null ? "—" : compactNumber(channel.videoCount, language), icon: Video, verified: channel.videoCount !== null },
  ].filter((item) => visibility[item.key as keyof typeof visibility])

  return (
    <section aria-labelledby="youtube-community-heading" className="relative isolate overflow-hidden rounded-[1.75rem] border border-[#D4AF57]/45 bg-[#0B1929] p-4 text-white shadow-[0_18px_50px_rgba(7,27,54,0.2)] sm:p-6 lg:p-8">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_88%_0%,rgba(212,175,87,0.16),transparent_35%),radial-gradient(ellipse_at_0%_100%,rgba(18,64,103,0.32),transparent_45%)]" />
      <div className="mb-5 flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.12em] text-[#E8C66D] sm:text-base">
        <Youtube aria-hidden="true" className="h-5 w-5 shrink-0 text-red-400" />
        <span>{t("youtube.communityEyebrow")}</span>
      </div>
      <h2 id="youtube-community-heading" className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t("youtube.communityTitle")}</h2>
      <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-300 sm:text-base sm:leading-7">{t("youtube.communityDescription")}</p>

      <div className={channels.length === 1 ? "mt-5" : "mt-5 grid gap-4 xl:grid-cols-2"}>
        {channels.map((channel) => {
          const videosHref = channel.handle ? `https://www.youtube.com/${channel.handle}/videos` : `${channel.url.replace(/\/$/, "")}/videos`
          const stats = statisticItems(channel)
          return (
            <article key={channel.id} className="overflow-hidden rounded-2xl border border-slate-600/70 bg-[#102235]/90 shadow-lg">
              <div className="flex flex-col gap-4 p-4 sm:p-5">
                <div className="flex min-w-0 items-center gap-3">
                  {channel.avatarUrl ? <Image src={channel.avatarUrl} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-full border border-[#D4AF57] object-cover" /> : <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-[#D4AF57]/70 bg-[#1c3043]"><Youtube className="h-7 w-7 text-red-400" /></span>}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h3 className="truncate text-lg font-bold sm:text-xl">{channel.name || t("youtube.channelNameUnavailable")}</h3>
                      <span className="inline-flex items-center rounded-full border border-[#D4AF57]/70 bg-[#D4AF57]/15 px-2.5 py-1 text-[11px] font-bold text-[#F0D785]">{t("youtube.officialChannel")}</span>
                    </div>
                    <p className="truncate text-sm text-slate-300">{channel.handle || channel.url}</p>
                  </div>
                </div>

                <div className={`grid grid-cols-2 gap-2.5 ${stats.length === 4 ? "lg:grid-cols-4" : stats.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                  {stats.map(({ key, label, value, icon: Icon, verified }) => (
                    <div key={key} className="flex min-h-[106px] flex-col items-center justify-center rounded-xl border border-white/5 bg-[#1b3043] px-2 py-3 text-center sm:min-h-[112px] sm:px-3">
                      <Icon aria-hidden="true" className={`mb-1.5 h-5 w-5 ${key === "subscribers" || key === "videos" ? "text-red-400" : "text-[#E8C66D]"}`} />
                      <strong className="text-xl font-extrabold tabular-nums tracking-tight sm:text-2xl">{value}</strong>
                      <span className="mt-0.5 text-xs leading-5 text-slate-300 sm:text-sm">{label}</span>
                      {!verified ? <span className="mt-0.5 text-[10px] leading-4 text-slate-400">{t("youtube.statUnavailable")}</span> : null}
                    </div>
                  ))}
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <a href={channel.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#ef202e] px-4 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-[#cf1724] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C66D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#102235]">
                    <Youtube aria-hidden="true" className="h-4 w-4" />{t("youtube.subscribe")}
                  </a>
                  <a href={videosHref} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-[#D4AF57]/80 bg-white/[0.04] px-4 py-2.5 text-center text-sm font-bold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C66D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#102235]">
                    {t("youtube.exploreVideos")}<ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  </a>
                </div>
              </div>

              <div className="border-t border-slate-600/60 bg-[#0b1b2c]/75 p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-white">{t("youtube.latestVideos")}</h4>
                  <span className="text-xs text-slate-400">{channel.videos.length ? t("youtube.verifiedPublicVideos", { count: channel.videos.length }) : t("youtube.videosAwaitingSync")}</span>
                </div>
                {channel.videos.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {channel.videos.slice(0, 6).map((video) => (
                    <a key={video.videoId} href={`https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}`} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-xl border border-slate-600/70 bg-[#1b3043] transition-colors hover:border-[#D4AF57] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57]">
                      <div className="relative aspect-video bg-slate-800">
                        <Image src={video.thumbnailUrl} alt="" fill sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 30vw" className="object-cover" />
                        <span aria-hidden="true" className="absolute inset-0 grid place-items-center bg-black/10 transition group-hover:bg-black/25"><span className="grid h-10 w-10 place-items-center rounded-full bg-red-600 text-white"><Play className="ml-0.5 h-4 w-4 fill-current" /></span></span>
                      </div>
                      <p className="line-clamp-2 min-h-12 p-3 text-sm font-semibold leading-5 text-white">{video.title}</p>
                    </a>
                  ))}
                </div> : <p className="text-sm text-slate-400">{t("youtube.noVideos")}</p>}
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
