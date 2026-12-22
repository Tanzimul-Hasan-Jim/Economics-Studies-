"use client"

import Image from "next/image"
import Link from "next/link"
import { ArrowRight, BookOpenCheck, ExternalLink, Github, Lightbulb, Target, UsersRound } from "lucide-react"

import { RevealSection } from "@/components/reveal-section"
import { YoutubeCommunitySection } from "@/components/youtube-community-section"
import { useLanguage } from "@/components/language-provider"
import type { LandingPageSettings } from "@/lib/landing-page"
import { developerProfile } from "@/lib/developer-profile"
import { GeneralNoticeBoardSection, type NoticeCardData } from "@/components/general-notice-board-section"
import { PublicInstructorCommunity } from "@/components/public-instructor-community"
import type { FacebookCommunityEntry, InstructorProfile } from "@/lib/public-community"

export function AboutPageView({ about, noticeBoard, instructors, facebookCommunity, communityCopy }: { about: LandingPageSettings["about"]; noticeBoard: { items: NoticeCardData[]; newIndicatorDays: number } | null; instructors: InstructorProfile[]; facebookCommunity: FacebookCommunityEntry[]; communityCopy: Pick<LandingPageSettings, "instructorsIntroEn" | "instructorsIntroBn" | "facebookCommunityIntroEn" | "facebookCommunityIntroBn" | "instructorCarousel"> }) {
  const { language } = useLanguage()
  const bn = language === "bn"
  const posts = about.posts.filter((post) => post.published)
  const copy = {
    title: bn ? "আমাদের সম্পর্কে" : "About Us",
    learning: bn ? "সহজভাবে শিখুন" : "Clear learning",
    learner: bn ? "শিক্ষার্থীকেন্দ্রিক" : "Learner focused",
    photoAlt: bn ? "শিক্ষার্থীরা একসঙ্গে শিখছে ও আলোচনা করছে" : "Students learning and discussing ideas together",
    photoCaption: bn ? "বাস্তব জীবনের সঙ্গে মিলিয়ে শেখা" : "Learning that connects ideas to the real world",
    purpose: bn ? "উদ্দেশ্য নিয়ে শিখুন" : "Learn with purpose",
    steps: bn ? "প্রতিটি ধাপে তৈরি হয় গভীর বোঝাপড়া" : "Every step builds understanding",
    mission: bn ? "আমাদের লক্ষ্য" : "Our mission",
    vision: bn ? "আমাদের স্বপ্ন" : "Our vision",
    valuesEyebrow: bn ? "যে নীতিগুলো আমাদের পথ দেখায়" : "What guides us",
    valuesTitle: bn ? "আমাদের মূল্যবোধ" : "Our values",
    valuesEmpty: bn ? "আমাদের মূল্যবোধ সম্পর্কে আরও তথ্য শিগগিরই আসছে।" : "More about our values is coming soon.",
    updatesEyebrow: bn ? "গল্প, ভাবনা ও খবর" : "Stories, ideas, and news",
    updatesTitle: bn ? "সাম্প্রতিক আপডেট" : "Latest updates",
    updatesDescription: bn ? "আমাদের শেখানোর পদ্ধতি, উপকরণ এবং Economics Studies-এর সাম্প্রতিক খবর জানুন।" : "Read more about our learning approach, resources, and what is happening at Economics Studies.",
    brand: bn ? "ইকোনমিকস স্টাডিজ" : "Economics Studies",
    postsEmpty: bn ? "নতুন পোস্ট শিগগিরই এখানে প্রকাশিত হবে।" : "New posts will appear here soon.",
  }

  return (
    <main className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <RevealSection className="about-reveal relative isolate overflow-hidden rounded-[2rem] bg-[#07111f] px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_90%_10%,_rgba(34,211,238,0.24),_transparent_38%),radial-gradient(ellipse_at_8%_100%,_rgba(99,102,241,0.2),_transparent_40%)]" />
        <div className="grid items-center gap-9 lg:grid-cols-[1fr_0.9fr] lg:gap-12">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-cyan-200"><span className="h-2 w-2 animate-pulse rounded-full bg-cyan-300" /> Economics Studies</p>
            <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">{copy.title}</h1>
            <p className="mt-5 max-w-3xl text-base leading-8 text-slate-200 sm:text-lg">{bn && about.introBn ? about.introBn : about.intro}</p>
            <div className="mt-8 flex flex-wrap gap-3 text-sm font-semibold text-cyan-50">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2"><BookOpenCheck className="h-4 w-4" /> {copy.learning}</span>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2"><UsersRound className="h-4 w-4" /> {copy.learner}</span>
            </div>
          </div>
          <div className="about-photo-frame relative mx-auto w-full max-w-xl lg:mx-0 lg:justify-self-end">
            <div className="absolute -inset-3 rounded-[2rem] border border-cyan-200/20" />
            <div className="relative aspect-[4/3] overflow-hidden rounded-[1.6rem] border border-white/15 shadow-2xl shadow-cyan-950/40">
              <Image src="/showcase/classroom-learning.jpg" alt={copy.photoAlt} fill priority sizes="(max-width: 1024px) 90vw, 42vw" className="object-cover transition duration-700 hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-cyan-950/10" />
              <p className="absolute inset-x-0 bottom-0 p-5 text-sm font-semibold text-white sm:p-6">{copy.photoCaption}</p>
            </div>
            <div className="about-float-card absolute -bottom-5 -left-2 flex items-center gap-3 rounded-2xl border border-white/70 bg-white p-3 text-slate-900 shadow-xl sm:-left-5 sm:p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-800"><BookOpenCheck className="h-5 w-5" /></span>
              <span><strong className="block text-sm">{copy.purpose}</strong><span className="text-xs text-slate-500">{copy.steps}</span></span>
            </div>
          </div>
        </div>
      </RevealSection>
      <PublicInstructorCommunity mode="instructors" instructors={instructors} entries={[]} copy={{ ...communityCopy.instructorCarousel, instructorsIntroEn: communityCopy.instructorsIntroEn, instructorsIntroBn: communityCopy.instructorsIntroBn, facebookIntroEn: communityCopy.facebookCommunityIntroEn, facebookIntroBn: communityCopy.facebookCommunityIntroBn }} />
      <YoutubeCommunitySection />
      <PublicInstructorCommunity mode="facebook" instructors={[]} entries={facebookCommunity} copy={{ ...communityCopy.instructorCarousel, instructorsIntroEn: communityCopy.instructorsIntroEn, instructorsIntroBn: communityCopy.instructorsIntroBn, facebookIntroEn: communityCopy.facebookCommunityIntroEn, facebookIntroBn: communityCopy.facebookCommunityIntroBn }} />
      <section className="about-reveal grid gap-4 md:grid-cols-2">
        <article className="about-card rounded-3xl border border-cyan-100 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-8">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-50 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200"><Target className="h-5 w-5" /></span>
          <h2 className="mt-4 text-xl font-black text-slate-950 dark:text-white">{copy.mission}</h2>
          <p className="mt-2 leading-7 text-slate-600 dark:text-slate-300">{bn && about.missionBn ? about.missionBn : about.mission}</p>
        </article>
        <article className="about-card rounded-3xl border border-violet-100 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-8">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-200"><Lightbulb className="h-5 w-5" /></span>
          <h2 className="mt-4 text-xl font-black text-slate-950 dark:text-white">{copy.vision}</h2>
          <p className="mt-2 leading-7 text-slate-600 dark:text-slate-300">{bn && about.visionBn ? about.visionBn : about.vision}</p>
        </article>
      </section>
      <section className="about-reveal" aria-labelledby="values-heading">
        <div className="mb-5"><p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-700 dark:text-cyan-300">{copy.valuesEyebrow}</p><h2 id="values-heading" className="mt-1 text-2xl font-black text-slate-950 dark:text-white sm:text-3xl">{copy.valuesTitle}</h2></div>
        {about.values.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{about.values.map((value, index) => <article key={value.title} style={{ animationDelay: `${index * 90}ms` }} className="about-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900"><h3 className="font-extrabold text-slate-950 dark:text-white">{bn && value.titleBn ? value.titleBn : value.title}</h3><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{bn && value.descriptionBn ? value.descriptionBn : value.description}</p></article>)}</div> : <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-slate-500">{copy.valuesEmpty}</p>}
      </section>
      {noticeBoard ? <GeneralNoticeBoardSection items={noticeBoard.items} newIndicatorDays={noticeBoard.newIndicatorDays} /> : null}
      <section className="about-reveal" aria-labelledby="updates-heading">
        <div className="mb-5"><p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-700 dark:text-cyan-300">{copy.updatesEyebrow}</p><h2 id="updates-heading" className="mt-1 text-2xl font-black text-slate-950 dark:text-white sm:text-3xl">{copy.updatesTitle}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">{copy.updatesDescription}</p></div>
        {posts.length ? <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{posts.map((post, index) => <article key={post.id} style={{ animationDelay: `${index * 110}ms` }} className="about-card flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="relative h-40 overflow-hidden bg-slate-200 dark:bg-slate-800"><Image src={index % 3 === 0 ? "/showcase/library-study.jpg" : index % 3 === 1 ? "/showcase/modern-classroom.jpg" : "/showcase/study-books.jpg"} alt="" fill sizes="(max-width: 768px) 90vw, 30vw" className="object-cover transition duration-700 hover:scale-105" /><div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 to-transparent" /></div>
          <div className="flex flex-1 flex-col p-5 sm:p-6"><div className="flex items-center justify-between gap-3 text-xs font-bold"><span className="rounded-full bg-cyan-50 px-3 py-1.5 text-cyan-900 dark:bg-cyan-950 dark:text-cyan-200">{bn && post.categoryBn ? post.categoryBn : post.category}</span><time className="text-slate-500 dark:text-slate-400">{post.date}</time></div><h3 className="mt-4 text-lg font-black leading-snug text-slate-950 dark:text-white">{bn && post.titleBn ? post.titleBn : post.title}</h3><p className="mt-2 text-sm font-medium leading-6 text-slate-700 dark:text-slate-200">{bn && post.excerptBn ? post.excerptBn : post.excerpt}</p><p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">{bn && post.bodyBn ? post.bodyBn : post.body}</p><span className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-cyan-800 dark:text-cyan-300">{copy.brand}<ArrowRight className="h-3.5 w-3.5" /></span></div>
        </article>)}</div> : <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-slate-500">{copy.postsEmpty}</p>}
      </section>
      <section className="about-reveal rounded-3xl border border-[#D4AF57]/30 bg-white p-6 shadow-sm dark:bg-slate-900 sm:p-8" aria-labelledby="developer-heading">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8B6818] dark:text-[#E5C36E]">{bn ? "প্রযুক্তি ও উন্নয়ন" : "Technology & Development"}</p>
        <div className="mt-4 grid items-center gap-5 sm:grid-cols-[auto_1fr]">
          {developerProfile.photoPath ? (
            <Image src={developerProfile.photoPath} alt={developerProfile.photoAlt} width={112} height={112} className="h-24 w-24 rounded-2xl object-cover sm:h-28 sm:w-28" />
          ) : (
            <div role="img" aria-label={developerProfile.name} className="grid h-24 w-24 place-items-center rounded-2xl border border-[#D4AF57]/50 bg-[#D4AF57]/15 font-serif text-3xl font-bold text-[#8B6818] dark:text-[#F1D58C] sm:h-28 sm:w-28">TH</div>
          )}
          <div className="min-w-0">
            <h2 id="developer-heading" className="text-xl font-black text-slate-950 dark:text-white sm:text-2xl">{developerProfile.name}</h2>
            <p className="mt-1 text-sm font-semibold text-[#8B6818] dark:text-[#E5C36E]">
              {bn ? "Economics Studies-এর সহ-প্রতিষ্ঠাতা এবং BD Economics-এর ডিজাইনার ও ডেভেলপার" : "Co-Founder of Economics Studies and Designer & Developer of BD Economics"}
            </p>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">{developerProfile.biography[language]}</p>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm font-semibold">
              <a href={developerProfile.facebookUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 text-blue-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57] dark:text-blue-300" aria-label={`${developerProfile.name} on Facebook`}>
                <ExternalLink aria-hidden="true" className="h-4 w-4" />Facebook
              </a>
              <a href={developerProfile.githubUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 text-slate-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57] dark:text-slate-200" aria-label={`${developerProfile.name} on GitHub`}>
                <Github aria-hidden="true" className="h-4 w-4" />GitHub
              </a>
              <Link href={developerProfile.profilePath} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0B1929] px-4 py-2 text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57] dark:bg-[#D4AF57] dark:text-[#0B1929] dark:hover:bg-[#E5C36E]">
                {bn ? "সম্পূর্ণ প্রোফাইল দেখুন" : "View Full Profile"}<ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
