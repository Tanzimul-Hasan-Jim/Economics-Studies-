import type { Metadata } from "next"
import Image from "next/image"
import { ArrowRight, BookOpenCheck, Lightbulb, Target, UsersRound } from "lucide-react"

import { RevealSection } from "@/components/reveal-section"
import { getLandingPageSettings } from "@/lib/landing-page-store"

export const metadata: Metadata = {
  title: "About Us",
  description: "Learn about Economics Studies, our mission, learning values, and latest updates.",
}

export const dynamic = "force-dynamic"

export default async function AboutPage() {
  const about = (await getLandingPageSettings()).about
  const posts = about.posts.filter((post) => post.published)

  return (
    <main className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <RevealSection className="about-reveal relative isolate overflow-hidden rounded-[2rem] bg-[#07111f] px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_90%_10%,_rgba(34,211,238,0.24),_transparent_38%),radial-gradient(ellipse_at_8%_100%,_rgba(99,102,241,0.2),_transparent_40%)]" />
        <div className="grid items-center gap-9 lg:grid-cols-[1fr_0.9fr] lg:gap-12">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-cyan-200"><span className="h-2 w-2 animate-pulse rounded-full bg-cyan-300" /> Economics Studies</p>
            <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">About Us</h1>
            <p className="mt-5 max-w-3xl text-base leading-8 text-slate-200 sm:text-lg">{about.intro}</p>
            <div className="mt-8 flex flex-wrap gap-3 text-sm font-semibold text-cyan-50">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2"><BookOpenCheck className="h-4 w-4" /> Clear learning</span>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2"><UsersRound className="h-4 w-4" /> Learner focused</span>
            </div>
          </div>
          <div className="about-photo-frame relative mx-auto w-full max-w-xl lg:mx-0 lg:justify-self-end">
            <div className="absolute -inset-3 rounded-[2rem] border border-cyan-200/20" />
            <div className="relative aspect-[4/3] overflow-hidden rounded-[1.6rem] border border-white/15 shadow-2xl shadow-cyan-950/40">
              <Image src="/showcase/classroom-learning.jpg" alt="Students learning and discussing ideas together" fill priority sizes="(max-width: 1024px) 90vw, 42vw" className="object-cover transition duration-700 hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-cyan-950/10" />
              <p className="absolute inset-x-0 bottom-0 p-5 text-sm font-semibold text-white sm:p-6">Learning that connects ideas to the real world</p>
            </div>
            <div className="about-float-card absolute -bottom-5 -left-2 flex items-center gap-3 rounded-2xl border border-white/70 bg-white p-3 text-slate-900 shadow-xl sm:-left-5 sm:p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-800"><BookOpenCheck className="h-5 w-5" /></span>
              <span><strong className="block text-sm">Learn with purpose</strong><span className="text-xs text-slate-500">Every step builds understanding</span></span>
            </div>
          </div>
        </div>
      </RevealSection>

      <section className="about-reveal grid gap-4 md:grid-cols-2">
        <article className="about-card rounded-3xl border border-cyan-100 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-8">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-50 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200"><Target className="h-5 w-5" /></span>
          <h2 className="mt-4 text-xl font-black text-slate-950 dark:text-white">Our mission</h2>
          <p className="mt-2 leading-7 text-slate-600 dark:text-slate-300">{about.mission}</p>
        </article>
        <article className="about-card rounded-3xl border border-violet-100 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-8">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-200"><Lightbulb className="h-5 w-5" /></span>
          <h2 className="mt-4 text-xl font-black text-slate-950 dark:text-white">Our vision</h2>
          <p className="mt-2 leading-7 text-slate-600 dark:text-slate-300">{about.vision}</p>
        </article>
      </section>

      <section className="about-reveal" aria-labelledby="values-heading">
        <div className="mb-5">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-700 dark:text-cyan-300">What guides us</p>
          <h2 id="values-heading" className="mt-1 text-2xl font-black text-slate-950 dark:text-white sm:text-3xl">Our values</h2>
        </div>
        {about.values.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {about.values.map((value, index) => <article key={value.title} style={{ animationDelay: `${index * 90}ms` }} className="about-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h3 className="font-extrabold text-slate-950 dark:text-white">{value.title}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{value.description}</p>
          </article>)}
        </div> : <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-slate-500">More about our values is coming soon.</p>}
      </section>

      <section className="about-reveal" aria-labelledby="updates-heading">
        <div className="mb-5">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-700 dark:text-cyan-300">Stories, ideas, and news</p>
          <h2 id="updates-heading" className="mt-1 text-2xl font-black text-slate-950 dark:text-white sm:text-3xl">Latest updates</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">Read more about our learning approach, resources, and what is happening at Economics Studies.</p>
        </div>
        {posts.length ? <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((post, index) => <article key={post.id} style={{ animationDelay: `${index * 110}ms` }} className="about-card flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="relative h-40 overflow-hidden bg-slate-200 dark:bg-slate-800">
              <Image src={index % 3 === 0 ? "/showcase/library-study.jpg" : index % 3 === 1 ? "/showcase/modern-classroom.jpg" : "/showcase/study-books.jpg"} alt="" fill sizes="(max-width: 768px) 90vw, 30vw" className="object-cover transition duration-700 hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 to-transparent" />
            </div>
            <div className="flex flex-1 flex-col p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3 text-xs font-bold"><span className="rounded-full bg-cyan-50 px-3 py-1.5 text-cyan-900 dark:bg-cyan-950 dark:text-cyan-200">{post.category}</span><time className="text-slate-500 dark:text-slate-400">{post.date}</time></div>
              <h3 className="mt-4 text-lg font-black leading-snug text-slate-950 dark:text-white">{post.title}</h3>
              <p className="mt-2 text-sm font-medium leading-6 text-slate-700 dark:text-slate-200">{post.excerpt}</p>
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">{post.body}</p>
              <span className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-cyan-800 dark:text-cyan-300">Economics Studies <ArrowRight className="h-3.5 w-3.5" /></span>
            </div>
          </article>)}
        </div> : <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-slate-500">New posts will appear here soon.</p>}
      </section>
    </main>
  )
}
