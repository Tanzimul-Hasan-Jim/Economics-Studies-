"use client"

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { useState } from "react"
import { useLanguage } from "@/components/language-provider"
import type { LandingPageSettings } from "@/lib/landing-page"
import type { FacebookCommunityEntry, InstructorProfile } from "@/lib/public-community"
import type { ManagedCourse } from "@/lib/course-store"
import { googleDriveImageUrlFromShareLink } from "@/lib/google-drive"
import { PublicInstructorCommunity } from "@/components/public-instructor-community"
import { demoFacebookCommunity, demoInstructor } from "@/lib/public-community-demo"

const input = "mt-1 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white"

export function AdminPublicCommunityEditor({ settings, courses, updateSettings }: {
  settings: LandingPageSettings
  courses: ManagedCourse[]
  updateSettings: (update: (current: LandingPageSettings) => LandingPageSettings) => void
}) {
  const { language } = useLanguage()
  const [uploading, setUploading] = useState("")
  const [uploadError, setUploadError] = useState("")
  const [uploadSuccess, setUploadSuccess] = useState("")
  const [brokenPreviews, setBrokenPreviews] = useState<Record<string, boolean>>({})
  const [previewMode, setPreviewMode] = useState<"zero" | "one" | "multiple">("multiple")
  const [previewViewport, setPreviewViewport] = useState<"mobile" | "tablet" | "desktop">("desktop")
  const bn = language === "bn"
  const t = (en: string, bangla: string) => bn ? bangla : en
  const setInstructor = (id: string, patch: Partial<InstructorProfile>) => updateSettings((current) => ({ ...current, instructors: current.instructors.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) }))
  const setCommunity = (id: string, patch: Partial<FacebookCommunityEntry>) => updateSettings((current) => ({ ...current, facebookCommunity: current.facebookCommunity.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) }))
  const reorder = <T extends { id: string; order: number }>(items: T[], id: string, direction: -1 | 1, setter: (next: T[]) => void) => {
    const next = [...items]
    const index = next.findIndex((item) => item.id === id)
    const target = index + direction
    if (index < 0 || target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    setter(next.map((item, position) => ({ ...item, order: (position + 1) * 10 })))
  }
  const addInstructor = () => {
    const id = crypto.randomUUID()
    updateSettings((current) => ({ ...current, instructors: [...current.instructors, { id, slug: `new-instructor-${id.slice(0, 8)}`, nameEn: "", nameBn: "", alternateNamesEn: "", alternateNamesBn: "", designationEn: "", designationBn: "", statementEn: "", statementBn: "", qualificationsEn: "", qualificationsBn: "", institutionsEn: "", institutionsBn: "", experienceEn: "", experienceBn: "", expertiseEn: "", expertiseBn: "", biographyEn: "", biographyBn: "", achievementsEn: "", achievementsBn: "", courseIds: [], bookIds: [], imageUrl: "", facebookUrl: "", youtubeUrl: "", linkedInUrl: "", email: "", whatsappUrl: "", contactConsent: false, demo: false, published: false, featured: false, order: current.instructors.length }] }))
  }
  const addEntry = (type: "PAGE" | "GROUP") => updateSettings((current) => ({ ...current, facebookCommunity: [...current.facebookCommunity, { id: crypto.randomUUID(), externalId: "", type, nameEn: "", nameBn: "", descriptionEn: "", descriptionBn: "", url: "https://www.facebook.com/", profileImageUrl: "", coverImageUrl: "", followerCount: null, memberCount: null, statisticsVerifiedAt: null, isPrivateGroup: false, officiallyVerified: false, demo: false, featured: false, enabled: false, order: current.facebookCommunity.length }] }))
  const removeInstructor = (id: string) => {
    const removingDemo = settings.instructors.find((entry) => entry.id === id)?.demo === true
    if (window.confirm(t("Remove this instructor profile? Unsaved changes to it will be lost.", "এই শিক্ষকের প্রোফাইল সরাবেন? এর অসংরক্ষিত পরিবর্তন মুছে যাবে।"))) updateSettings((current) => ({ ...current, instructors: current.instructors.filter((entry) => entry.id !== id), ...(removingDemo ? { instructorDemosDismissed: true } : {}) }))
  }
  const removeCommunity = (id: string) => {
    const removingDemo = settings.facebookCommunity.find((entry) => entry.id === id)?.demo === true
    if (window.confirm(t("Remove this Facebook community entry? Unsaved changes to it will be lost.", "এই Facebook কমিউনিটি এন্ট্রি সরাবেন? এর অসংরক্ষিত পরিবর্তন মুছে যাবে।"))) updateSettings((current) => ({ ...current, facebookCommunity: current.facebookCommunity.filter((entry) => entry.id !== id), ...(removingDemo ? { communityDemosDismissed: true } : {}) }))
  }
  const convertInstructorDemo = (person: InstructorProfile) => {
    const complete = person.nameEn.trim().length > 2 && person.statementEn.trim().length > 10 && person.biographyEn.trim().length > 20 && !/sample|demo/i.test(`${person.nameEn} ${person.designationEn} ${person.statementEn} ${person.biographyEn}`)
    if (!complete) { setUploadError(t("Replace the demo name, statement, and biography with complete genuine information first.", "ডেমো নাম, বক্তব্য ও জীবনী আগে সম্পূর্ণ আসল তথ্য দিয়ে পরিবর্তন করুন।")); return }
    if (window.confirm(t("Convert this sample to a genuine draft profile? Verify every detail before publishing.", "এই নমুনাটিকে আসল খসড়া প্রোফাইলে রূপান্তর করবেন? প্রকাশের আগে সব তথ্য যাচাই করুন।"))) setInstructor(person.id, {
      demo: false,
      published: false,
      featured: false,
      qualificationsEn: /sample|demo/i.test(person.qualificationsEn) ? "" : person.qualificationsEn,
      qualificationsBn: /নমুনা|ডেমো/.test(person.qualificationsBn) ? "" : person.qualificationsBn,
      institutionsEn: /sample|demo/i.test(person.institutionsEn) ? "" : person.institutionsEn,
      institutionsBn: /নমুনা|ডেমো/.test(person.institutionsBn) ? "" : person.institutionsBn,
      experienceEn: /sample|demo/i.test(person.experienceEn) ? "" : person.experienceEn,
      experienceBn: /নমুনা|ডেমো/.test(person.experienceBn) ? "" : person.experienceBn,
      expertiseEn: /sample|demo/i.test(person.expertiseEn) ? "" : person.expertiseEn,
      expertiseBn: /নমুনা|ডেমো/.test(person.expertiseBn) ? "" : person.expertiseBn,
      biographyBn: /নমুনা|ডেমো/.test(person.biographyBn) ? "" : person.biographyBn,
      achievementsEn: /sample|demo/i.test(person.achievementsEn) ? "" : person.achievementsEn,
      achievementsBn: /নমুনা|ডেমো/.test(person.achievementsBn) ? "" : person.achievementsBn,
    })
  }
  const convertCommunityDemo = (entry: FacebookCommunityEntry) => {
    const complete = entry.nameEn.trim().length > 2 && entry.descriptionEn.trim().length > 15 && entry.url !== "https://www.facebook.com/" && !/demo|sample/i.test(`${entry.nameEn} ${entry.descriptionEn}`)
    if (!complete) { setUploadError(t("Add a genuine name, description, and official Facebook URL before converting this demo.", "ডেমোটি রূপান্তরের আগে আসল নাম, বিবরণ ও অফিসিয়াল Facebook URL দিন।")); return }
    if (window.confirm(t("Convert this sample to a genuine community entry? Verify it before enabling publicly.", "এই নমুনাটিকে আসল কমিউনিটি এন্ট্রিতে রূপান্তর করবেন? প্রকাশ্যে চালুর আগে যাচাই করুন।"))) setCommunity(entry.id, { demo: false, enabled: false, featured: false, officiallyVerified: false })
  }
  const previewInstructors = previewMode === "zero" ? [] : previewMode === "one" ? [demoInstructor] : [demoInstructor, { ...demoInstructor, id: "demo-instructor-preview-2", slug: "sample-instructor-demo-2", nameEn: "Second Sample Instructor (DEMO)", nameBn: "দ্বিতীয় নমুনা শিক্ষক (ডেমো)", order: 1 }]
  // Six synthetic entries let admins preview the View More / Show Less states;
  // these are never included in settings or saved to the database.
  const previewEntries = previewMode === "zero" ? [] : previewMode === "one" ? demoFacebookCommunity.slice(0, 1) : [
    ...demoFacebookCommunity,
    { ...demoFacebookCommunity[4], id: "preview-extra-community-1", nameEn: "Additional Preview Group (DEMO)", nameBn: "অতিরিক্ত নমুনা গ্রুপ (ডেমো)", order: 5 },
  ]
  const previewCopy = { autoPlay: true, intervalSeconds: settings.instructorCarousel.intervalSeconds, instructorsIntroEn: settings.instructorsIntroEn, instructorsIntroBn: settings.instructorsIntroBn, facebookIntroEn: settings.facebookCommunityIntroEn, facebookIntroBn: settings.facebookCommunityIntroBn }
  const field = (label: string, value: string, onChange: (value: string) => void, props: { type?: string; required?: boolean; placeholder?: string } = {}) => <label className="block min-w-0 text-sm font-medium text-slate-700 dark:text-slate-200">{label}<input className={input} type={props.type ?? "text"} required={props.required} value={value} placeholder={props.placeholder} onChange={(event) => onChange(event.target.value)} /></label>
  const textAreaField = (label: string, value: string, onChange: (value: string) => void, maxLength: number) => <label className="block min-w-0 text-sm font-medium text-slate-700 dark:text-slate-200">{label}<textarea className={`${input} min-h-24 resize-y`} maxLength={maxLength} value={value} onChange={(event) => onChange(event.target.value)} /></label>
  const imageField = (label: string, value: string, onChange: (value: string) => void, key: string, onRemove?: () => void) => {
    const previewUrl = googleDriveImageUrlFromShareLink(value) ?? value
    const previewUnavailable = Boolean(value && brokenPreviews[key])
    return <div className="min-w-0 sm:col-span-2 text-sm font-medium text-slate-700 dark:text-slate-200">
      <label className="block">{label}<input className={input} type="text" inputMode="url" value={value} placeholder={t("Paste an image URL or Google Drive share link", "ছবির URL বা Google Drive শেয়ার লিংক দিন")} onChange={(event) => { setUploadSuccess(""); setBrokenPreviews((current) => ({ ...current, [key]: false })); onChange(event.target.value) }} /></label>
      <div className="mt-2 grid min-h-24 grid-cols-[5rem_minmax(0,1fr)] items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-900/50">
        <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 text-center text-[10px] leading-4 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
          {value && !previewUnavailable ? <Image unoptimized src={previewUrl} alt={t("Selected instructor or community image preview", "নির্বাচিত শিক্ষক বা কমিউনিটির ছবির প্রিভিউ")} width={80} height={80} onError={() => setBrokenPreviews((current) => ({ ...current, [key]: true }))} className="h-20 w-20 object-cover" /> : <span className="px-1">{previewUnavailable ? t("Preview unavailable", "প্রিভিউ দেখা যাচ্ছে না") : t("Photo preview", "ছবির প্রিভিউ")}</span>}
        </div>
        <div className="min-w-0 space-y-2">
          <p className="break-all text-xs leading-5 text-slate-500 dark:text-slate-400">{value || t("Drive links must be shared with anyone who has the link.", "Drive লিংকটি ‘Anyone with the link’ হিসেবে শেয়ার করতে হবে।")}</p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:border-amber-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-amber-500 dark:border-slate-700 dark:text-slate-200">{uploading === key ? t("Uploading photo…", "ছবি আপলোড হচ্ছে…") : t("Choose and upload photo", "ছবি বেছে আপলোড করুন")}<input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={Boolean(uploading)} aria-label={t("Upload image", "ছবি আপলোড করুন")} onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void uploadImage(file, key, onChange) }} /></label>
            {value && onRemove ? <Button type="button" variant="outline" onClick={onRemove}>{t("Remove photo", "ছবি সরান")}</Button> : null}
          </div>
          {previewUnavailable ? <p role="status" className="text-xs font-medium text-amber-800 dark:text-amber-300">{t("Check that the image URL is public, or upload the image here.", "ছবির লিংকটি সবার জন্য উন্মুক্ত কি না দেখুন, অথবা এখানেই ছবি আপলোড করুন।")}</p> : null}
          {uploadSuccess === key ? <p role="status" className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">{t("Photo uploaded. Click Save and publish to save the profile.", "ছবি আপলোড হয়েছে। প্রোফাইলে রাখতে ‘Save and publish’ চাপুন।")}</p> : null}
        </div>
      </div>
    </div>
  }
  async function uploadImage(file: File, key: string, onChange: (url: string) => void) {
    setUploading(key)
    setUploadError("")
    setUploadSuccess("")
    try {
      const form = new FormData()
      form.set("file", file)
      form.set("purpose", "public-profile")
      const response = await fetch("/api/admin/site-images", { method: "POST", body: form })
      const result = await response.json()
      if (!response.ok || typeof result.url !== "string") throw new Error(result.error || t("Image upload failed.", "ছবি আপলোড করা যায়নি।"))
      onChange(result.url)
      setUploadSuccess(key)
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : t("Image upload failed.", "ছবি আপলোড করা যায়নি।"))
    } finally {
      setUploading("")
    }
  }
  const check = (label: string, checked: boolean, onChange: (checked: boolean) => void) => <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200"><input type="checkbox" className="h-4 w-4 accent-amber-600" checked={checked} onChange={(event) => onChange(event.target.checked)} />{label}</label>

  return <>
    {uploadError ? <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{uploadError}</p> : null}
    {uploading ? <p role="status" className="text-sm text-slate-500">{t("Uploading image…", "ছবি আপলোড হচ্ছে…")}</p> : null}
    <section className="space-y-4 rounded-2xl border border-slate-200 p-5 dark:border-slate-700 sm:p-6" aria-labelledby="admin-instructors-title">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 id="admin-instructors-title" className="font-bold text-slate-950 dark:text-white">{t("Instructor profiles", "শিক্ষক পরিচিতি")}</h3><p className="mt-1 max-w-3xl text-sm text-slate-500">{t("Published profiles are public. Personal contact links are shown only when contact consent is enabled. Enter only verified professional information.", "প্রকাশিত পরিচিতি সবার জন্য দৃশ্যমান। যোগাযোগের সম্মতি চালু থাকলেই ব্যক্তিগত যোগাযোগের লিংক দেখানো হবে। শুধু যাচাইকৃত পেশাগত তথ্য দিন।")}</p></div><Button type="button" variant="outline" onClick={addInstructor}><Plus className="mr-2 h-4 w-4" />{t("Add instructor", "শিক্ষক যোগ করুন")}</Button></div>
      {check(t("Show instructor section on About", "About পাতায় শিক্ষক পরিচিতি দেখান"), settings.instructorsEnabled, (instructorsEnabled) => updateSettings((current) => ({ ...current, instructorsEnabled })) )}
      <div className="grid gap-3 sm:grid-cols-2">{textAreaField(t("Instructor introduction (English)", "শিক্ষক পরিচিতির ভূমিকা (ইংরেজি)"), settings.instructorsIntroEn, (instructorsIntroEn) => updateSettings((current) => ({ ...current, instructorsIntroEn })), 600)}{textAreaField(t("Instructor introduction (Bengali)", "শিক্ষক পরিচিতির ভূমিকা (বাংলা)"), settings.instructorsIntroBn, (instructorsIntroBn) => updateSettings((current) => ({ ...current, instructorsIntroBn })), 600)}</div>
      <div className="grid gap-3 sm:grid-cols-2">{check(t("Enable instructor carousel autoplay", "শিক্ষক ক্যারোসেলের স্বয়ংক্রিয় প্রদর্শন চালু করুন"), settings.instructorCarousel.autoPlay, (autoPlay) => updateSettings((current) => ({ ...current, instructorCarousel: { ...current.instructorCarousel, autoPlay } })))}{field(t("Carousel interval in seconds (4–30)", "ক্যারোসেলের বিরতি (৪–৩০ সেকেন্ড)"), String(settings.instructorCarousel.intervalSeconds), (value) => updateSettings((current) => ({ ...current, instructorCarousel: { ...current.instructorCarousel, intervalSeconds: Number(value) } })), { type: "number" })}</div>
      {settings.instructors.map((person, index) => <fieldset key={person.id} className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><legend className="px-1 text-xs font-bold text-slate-500">{t("Instructor", "শিক্ষক")} {index + 1}</legend><div className="flex gap-2"><Button type="button" variant="outline" aria-label={t("Move up", "উপরে নিন")} onClick={() => reorder(settings.instructors, person.id, -1, (instructors) => updateSettings((current) => ({ ...current, instructors })))} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button><Button type="button" variant="outline" aria-label={t("Move down", "নিচে নিন")} onClick={() => reorder(settings.instructors, person.id, 1, (instructors) => updateSettings((current) => ({ ...current, instructors })))} disabled={index === settings.instructors.length - 1}><ArrowDown className="h-4 w-4" /></Button><Button type="button" variant="outline" className="ml-auto text-red-700" onClick={() => removeInstructor(person.id)}><Trash2 className="mr-2 h-4 w-4" />{t("Remove", "সরান")}</Button></div><div className="grid gap-3 sm:grid-cols-2">
        {field(t("English full name", "ইংরেজি পূর্ণ নাম"), person.nameEn, (nameEn) => setInstructor(person.id, { nameEn }), { required: true })}
        {field(t("Bengali full name", "বাংলা পূর্ণ নাম"), person.nameBn, (nameBn) => setInstructor(person.id, { nameBn }))}
        {textAreaField(t("Verified alternate names (English; one per line)", "যাচাইকৃত বিকল্প নাম (ইংরেজি; প্রতি লাইনে একটি)"), person.alternateNamesEn, (alternateNamesEn) => setInstructor(person.id, { alternateNamesEn }), 600)}
        {textAreaField(t("Verified alternate names (Bengali; one per line)", "যাচাইকৃত বিকল্প নাম (বাংলা; প্রতি লাইনে একটি)"), person.alternateNamesBn, (alternateNamesBn) => setInstructor(person.id, { alternateNamesBn }), 600)}
        {field(t("Public profile URL slug", "প্রোফাইল URL স্লাগ"), person.slug, (slug) => setInstructor(person.id, { slug: slug.toLowerCase().replace(/[^a-z0-9-]/g, "-") }), { required: true, placeholder: "instructor-name" })}
        {imageField(t("Profile photo URL", "প্রোফাইল ছবির URL"), person.imageUrl, (imageUrl) => setInstructor(person.id, { imageUrl }), `instructor-${person.id}`, () => setInstructor(person.id, { imageUrl: "" }))}
        {field(t("Designation (English)", "পদবি (ইংরেজি)"), person.designationEn, (designationEn) => setInstructor(person.id, { designationEn }))}
        {field(t("Designation (Bengali)", "পদবি (বাংলা)"), person.designationBn, (designationBn) => setInstructor(person.id, { designationBn }))}
        {field(t("Short statement (English)", "সংক্ষিপ্ত পরিচিতি (ইংরেজি)"), person.statementEn, (statementEn) => setInstructor(person.id, { statementEn }))}
        {field(t("Short statement (Bengali)", "সংক্ষিপ্ত পরিচিতি (বাংলা)"), person.statementBn, (statementBn) => setInstructor(person.id, { statementBn }))}
        {textAreaField(t("Academic qualifications (English)", "শিক্ষাগত যোগ্যতা (ইংরেজি)"), person.qualificationsEn, (qualificationsEn) => setInstructor(person.id, { qualificationsEn }), 1200)}
        {textAreaField(t("Academic qualifications (Bengali)", "শিক্ষাগত যোগ্যতা (বাংলা)"), person.qualificationsBn, (qualificationsBn) => setInstructor(person.id, { qualificationsBn }), 1200)}
        {textAreaField(t("Educational institutions (English)", "শিক্ষাপ্রতিষ্ঠান (ইংরেজি)"), person.institutionsEn, (institutionsEn) => setInstructor(person.id, { institutionsEn }), 1200)}
        {textAreaField(t("Educational institutions (Bengali)", "শিক্ষাপ্রতিষ্ঠান (বাংলা)"), person.institutionsBn, (institutionsBn) => setInstructor(person.id, { institutionsBn }), 1200)}
        {field(t("Teaching experience (English)", "শিক্ষকতার অভিজ্ঞতা (ইংরেজি)"), person.experienceEn, (experienceEn) => setInstructor(person.id, { experienceEn }))}
        {field(t("Teaching experience (Bengali)", "শিক্ষকতার অভিজ্ঞতা (বাংলা)"), person.experienceBn, (experienceBn) => setInstructor(person.id, { experienceBn }))}
        {textAreaField(t("Subject expertise (English; one item per line)", "বিষয়ভিত্তিক দক্ষতা (ইংরেজি; প্রতি লাইনে একটি)"), person.expertiseEn, (expertiseEn) => setInstructor(person.id, { expertiseEn }), 1200)}
        {textAreaField(t("Subject expertise (Bengali; one item per line)", "বিষয়ভিত্তিক দক্ষতা (বাংলা; প্রতি লাইনে একটি)"), person.expertiseBn, (expertiseBn) => setInstructor(person.id, { expertiseBn }), 1200)}
        {textAreaField(t("Professional biography (English)", "পেশাগত জীবনী (ইংরেজি)"), person.biographyEn, (biographyEn) => setInstructor(person.id, { biographyEn }), 5000)}
        {textAreaField(t("Professional biography (Bengali)", "পেশাগত জীবনী (বাংলা)"), person.biographyBn, (biographyBn) => setInstructor(person.id, { biographyBn }), 5000)}
        {textAreaField(t("Professional achievements (English)", "পেশাগত অর্জন (ইংরেজি)"), person.achievementsEn, (achievementsEn) => setInstructor(person.id, { achievementsEn }), 2000)}
        {textAreaField(t("Professional achievements (Bengali)", "পেশাগত অর্জন (বাংলা)"), person.achievementsBn, (achievementsBn) => setInstructor(person.id, { achievementsBn }), 2000)}
        {field("Facebook URL", person.facebookUrl, (facebookUrl) => setInstructor(person.id, { facebookUrl }), { type: "url" })}
        {field("YouTube channel URL", person.youtubeUrl, (youtubeUrl) => setInstructor(person.id, { youtubeUrl }), { type: "url" })}
        {field("LinkedIn profile URL", person.linkedInUrl, (linkedInUrl) => setInstructor(person.id, { linkedInUrl }), { type: "url" })}
        {field("Email", person.email, (email) => setInstructor(person.id, { email }), { type: "email" })}
        {field("WhatsApp URL", person.whatsappUrl, (whatsappUrl) => setInstructor(person.id, { whatsappUrl }), { type: "url" })}
      </div>
      <fieldset className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700"><legend className="px-1 text-xs font-semibold text-slate-600 dark:text-slate-300">{t("Associated published courses", "সংশ্লিষ্ট প্রকাশিত কোর্স")}</legend>{courses.filter((course) => course.published !== false).length ? courses.filter((course) => course.published !== false).map((course) => <label key={course.id} className="flex min-h-11 items-center gap-2 text-sm text-slate-700 dark:text-slate-200"><input type="checkbox" className="h-4 w-4 accent-amber-600" checked={person.courseIds.includes(course.id)} onChange={(event) => setInstructor(person.id, { courseIds: event.target.checked ? [...new Set([...person.courseIds, course.id])] : person.courseIds.filter((id) => id !== course.id) })} />{course.title}</label>) : <p className="text-sm text-slate-500">{t("No published courses are available to link.", "লিংক করার মতো প্রকাশিত কোর্স নেই।")}</p>}</fieldset>
      <fieldset className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700"><legend className="px-1 text-xs font-semibold text-slate-600 dark:text-slate-300">{t("Associated published books", "সংশ্লিষ্ট প্রকাশিত বই")}</legend>{settings.books.filter((book) => book.published).length ? settings.books.filter((book) => book.published).map((book) => <label key={book.id} className="flex min-h-11 items-center gap-2 text-sm text-slate-700 dark:text-slate-200"><input type="checkbox" className="h-4 w-4 accent-amber-600" checked={person.bookIds.includes(book.id)} onChange={(event) => setInstructor(person.id, { bookIds: event.target.checked ? [...new Set([...person.bookIds, book.id])] : person.bookIds.filter((id) => id !== book.id) })} />{book.title}</label>) : <p className="text-sm text-slate-500">{t("No published books are available to link.", "লিংক করার মতো প্রকাশিত বই নেই।")}</p>}</fieldset>
      <div className="grid gap-1 sm:grid-cols-2">{check(t("I have consent to publish these contact details", "এই যোগাযোগের তথ্য প্রকাশের সম্মতি আছে"), person.contactConsent, (contactConsent) => setInstructor(person.id, { contactConsent }))}{check(t("Publish this profile", "এই পরিচিতি প্রকাশ করুন"), person.published, (published) => setInstructor(person.id, { published }))}{check(t("Featured profile", "বিশেষভাবে দেখান"), person.featured, (featured) => setInstructor(person.id, { featured }))}</div>{person.demo ? <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-300/70 bg-amber-50 p-3 dark:bg-amber-950/30"><span className="text-sm font-bold text-amber-900 dark:text-amber-200">{t("DEMO SAMPLE — excluded from instructor SEO and profile pages", "ডেমো নমুনা — instructor SEO ও profile page-এ অন্তর্ভুক্ত নয়")}</span><Button type="button" variant="outline" onClick={() => convertInstructorDemo(person)}>{t("Convert to genuine draft", "আসল খসড়ায় রূপান্তর করুন")}</Button></div> : null}</fieldset>)}
      {!settings.instructors.length ? <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">{t("No instructor profiles configured.", "কোনো শিক্ষক পরিচিতি যোগ করা হয়নি।")}</p> : null}
    </section>
    <section className="space-y-4 rounded-2xl border border-slate-200 p-5 dark:border-slate-700 sm:p-6" aria-labelledby="admin-facebook-title">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 id="admin-facebook-title" className="font-bold text-slate-950 dark:text-white">{t("Facebook Pages & Groups", "Facebook পেজ ও গ্রুপ")}</h3><p className="mt-1 max-w-3xl text-sm text-slate-500">{t("Manual, verified public information only. Private groups and their member data are never displayed; no scraping or visitor API calls are used.", "শুধু যাচাইকৃত প্রকাশ্য তথ্য দিন। ব্যক্তিগত গ্রুপ বা সদস্যসংখ্যা দেখানো হবে না; scraping বা দর্শকভিত্তিক API কল নেই।")}</p></div><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => addEntry("PAGE")}><Plus className="mr-2 h-4 w-4" />{t("Add Page", "পেজ যোগ করুন")}</Button><Button type="button" variant="outline" onClick={() => addEntry("GROUP")}><Plus className="mr-2 h-4 w-4" />{t("Add Group", "গ্রুপ যোগ করুন")}</Button></div></div>
      {check(t("Show Facebook community section on About", "About পাতায় Facebook কমিউনিটি দেখান"), settings.facebookCommunityEnabled, (facebookCommunityEnabled) => updateSettings((current) => ({ ...current, facebookCommunityEnabled })) )}
      <div className="grid gap-3 sm:grid-cols-2">{textAreaField(t("Community introduction (English)", "কমিউনিটি পরিচিতি (ইংরেজি)"), settings.facebookCommunityIntroEn, (facebookCommunityIntroEn) => updateSettings((current) => ({ ...current, facebookCommunityIntroEn })), 600)}{textAreaField(t("Community introduction (Bengali)", "কমিউনিটি পরিচিতি (বাংলা)"), settings.facebookCommunityIntroBn, (facebookCommunityIntroBn) => updateSettings((current) => ({ ...current, facebookCommunityIntroBn })), 600)}</div>
      {settings.facebookCommunity.map((entry, index) => <fieldset key={entry.id} className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><legend className="px-1 text-xs font-bold text-slate-500">{entry.type === "PAGE" ? t("Facebook Page", "Facebook পেজ") : t("Facebook Group", "Facebook গ্রুপ")} {index + 1}</legend><div className="flex gap-2"><Button type="button" variant="outline" aria-label={t("Move up", "উপরে নিন")} onClick={() => reorder(settings.facebookCommunity, entry.id, -1, (facebookCommunity) => updateSettings((current) => ({ ...current, facebookCommunity })))} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button><Button type="button" variant="outline" aria-label={t("Move down", "নিচে নিন")} onClick={() => reorder(settings.facebookCommunity, entry.id, 1, (facebookCommunity) => updateSettings((current) => ({ ...current, facebookCommunity })))} disabled={index === settings.facebookCommunity.length - 1}><ArrowDown className="h-4 w-4" /></Button><Button type="button" variant="outline" className="ml-auto text-red-700" onClick={() => removeCommunity(entry.id)}><Trash2 className="mr-2 h-4 w-4" />{t("Remove", "সরান")}</Button></div><div className="grid gap-3 sm:grid-cols-2">
        {field(t("English name", "ইংরেজি নাম"), entry.nameEn, (nameEn) => setCommunity(entry.id, { nameEn }), { required: true })}
        {field(t("Bengali name", "বাংলা নাম"), entry.nameBn, (nameBn) => setCommunity(entry.id, { nameBn }))}
        {field(t("Official Facebook URL", "অফিশিয়াল Facebook URL"), entry.url, (url) => setCommunity(entry.id, { url }), { type: "url", required: true })}
        {field(t("Short description (English)", "সংক্ষিপ্ত বিবরণ (ইংরেজি)"), entry.descriptionEn, (descriptionEn) => setCommunity(entry.id, { descriptionEn }))}
        {field(t("Short description (Bengali)", "সংক্ষিপ্ত বিবরণ (বাংলা)"), entry.descriptionBn, (descriptionBn) => setCommunity(entry.id, { descriptionBn }))}
        {imageField(t("Page or Group image (optional)", "পেজ বা গ্রুপের ছবি (ঐচ্ছিক)"), entry.profileImageUrl, (profileImageUrl) => setCommunity(entry.id, { profileImageUrl }), `facebook-profile-${entry.id}`)}
        {(entry.profileImageUrl || entry.coverImageUrl) ? <Button type="button" variant="outline" onClick={() => setCommunity(entry.id, { profileImageUrl: "", coverImageUrl: "" })}>{t("Remove image", "ছবি সরান")}</Button> : null}
      </div><div className="grid gap-1 sm:grid-cols-2">{entry.type === "GROUP" ? check(t("This is a private or restricted group (hidden publicly)", "এটি ব্যক্তিগত বা সীমিত গ্রুপ (প্রকাশ্যে দেখানো হবে না)"), entry.isPrivateGroup, (isPrivateGroup) => setCommunity(entry.id, { isPrivateGroup })) : <>{check(t("Feature as the primary Page", "প্রধান পেজ হিসেবে দেখান"), entry.featured, (featured) => updateSettings((current) => ({ ...current, facebookCommunity: current.facebookCommunity.map((item) => item.type === "PAGE" ? { ...item, featured: item.id === entry.id && featured } : item) })))}{check(t("I verified this is our official Page", "এটি আমাদের অফিসিয়াল পেজ বলে যাচাই করেছি"), entry.officiallyVerified, (officiallyVerified) => setCommunity(entry.id, { officiallyVerified }))}</>}{entry.type === "GROUP" ? check(t("Featured in the community list", "কমিউনিটি তালিকায় বিশেষভাবে দেখান"), entry.featured, (featured) => setCommunity(entry.id, { featured })) : null}{check(t("Enabled on the public page", "প্রকাশ্য পাতায় চালু"), entry.enabled, (enabled) => setCommunity(entry.id, { enabled }))}</div>{entry.demo ? <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-300/70 bg-amber-50 p-3 dark:bg-amber-950/30"><span className="text-sm font-bold text-amber-900 dark:text-amber-200">{t("DEMO SAMPLE — no API, statistics, or active external link", "ডেমো নমুনা — API, পরিসংখ্যান বা সক্রিয় বাহ্যিক লিংক নেই")}</span><Button type="button" variant="outline" onClick={() => convertCommunityDemo(entry)}>{t("Convert to genuine draft", "আসল খসড়ায় রূপান্তর করুন")}</Button></div> : null}</fieldset>)}
      {!settings.facebookCommunity.length ? <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">{t("No Facebook pages or groups configured.", "Facebook পেজ বা গ্রুপ যোগ করা হয়নি।")}</p> : null}
    </section>
    <section className="space-y-4 rounded-2xl border border-dashed border-amber-400 p-4 sm:p-6" aria-labelledby="community-live-preview-title">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h3 id="community-live-preview-title" className="font-bold text-slate-950 dark:text-white">{t("Live preview — synthetic only", "লাইভ প্রিভিউ — শুধু নমুনা তথ্য")}</h3><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{t("This preview never changes saved settings. Use the site language and theme controls to check Bengali/English and light/dark rendering.", "এই প্রিভিউ সংরক্ষিত সেটিংস বদলায় না। বাংলা/ইংরেজি ও হালকা/গাঢ় থিম যাচাইয়ে সাইটের ভাষা ও থিম নিয়ন্ত্রণ ব্যবহার করুন।")}</p></div><div className="flex flex-wrap gap-2"><label className="text-xs font-semibold">{t("Content", "কনটেন্ট")}<select className={input} value={previewMode} onChange={(event) => setPreviewMode(event.target.value as typeof previewMode)}><option value="zero">{t("Zero", "শূন্য")}</option><option value="one">{t("One", "একটি")}</option><option value="multiple">{t("Multiple", "একাধিক")}</option></select></label><label className="text-xs font-semibold">{t("Viewport", "ভিউপোর্ট")}<select className={input} value={previewViewport} onChange={(event) => setPreviewViewport(event.target.value as typeof previewViewport)}><option value="mobile">{t("Mobile", "মোবাইল")}</option><option value="tablet">{t("Tablet", "ট্যাবলেট")}</option><option value="desktop">{t("Desktop", "ডেস্কটপ")}</option></select></label></div></div>
      <div className="mx-auto w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-950" style={{ maxWidth: previewViewport === "mobile" ? 390 : previewViewport === "tablet" ? 768 : 1200 }}>
        {!previewInstructors.length && !previewEntries.length ? <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{t("Both public sections are hidden when no entries exist.", "কোনো এন্ট্রি না থাকলে দুইটি প্রকাশ্য section-ই লুকানো থাকে।")}</p> : <PublicInstructorCommunity instructors={previewInstructors} entries={previewEntries} copy={previewCopy} />}
      </div>
    </section>
  </>
}
