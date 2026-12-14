"use client"

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useState } from "react"
import { useLanguage } from "@/components/language-provider"
import type { LandingPageSettings } from "@/lib/landing-page"
import type { FacebookCommunityEntry, InstructorProfile } from "@/lib/public-community"
import type { ManagedCourse } from "@/lib/course-store"

const input = "mt-1 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white"

export function AdminPublicCommunityEditor({ settings, courses, updateSettings }: {
  settings: LandingPageSettings
  courses: ManagedCourse[]
  updateSettings: (update: (current: LandingPageSettings) => LandingPageSettings) => void
}) {
  const { language } = useLanguage()
  const [uploading, setUploading] = useState("")
  const [uploadError, setUploadError] = useState("")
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
    updateSettings((current) => ({ ...current, instructors: [...current.instructors, { id, slug: `new-instructor-${id.slice(0, 8)}`, nameEn: "", nameBn: "", designationEn: "", designationBn: "", statementEn: "", statementBn: "", qualificationsEn: "", qualificationsBn: "", institutionsEn: "", institutionsBn: "", experienceEn: "", experienceBn: "", expertiseEn: "", expertiseBn: "", biographyEn: "", biographyBn: "", achievementsEn: "", achievementsBn: "", courseIds: [], bookIds: [], imageUrl: "", facebookUrl: "", email: "", whatsappUrl: "", contactConsent: false, published: false, featured: false, order: current.instructors.length }] }))
  }
  const addEntry = (type: "PAGE" | "GROUP") => updateSettings((current) => ({ ...current, facebookCommunity: [...current.facebookCommunity, { id: crypto.randomUUID(), externalId: "", type, nameEn: "", nameBn: "", descriptionEn: "", descriptionBn: "", url: "https://www.facebook.com/", profileImageUrl: "", coverImageUrl: "", followerCount: null, memberCount: null, statisticsVerifiedAt: null, isPrivateGroup: false, featured: false, enabled: false, order: current.facebookCommunity.length }] }))
  const field = (label: string, value: string, onChange: (value: string) => void, props: { type?: string; required?: boolean; placeholder?: string } = {}) => <label className="block min-w-0 text-sm font-medium text-slate-700 dark:text-slate-200">{label}<input className={input} type={props.type ?? "text"} required={props.required} value={value} placeholder={props.placeholder} onChange={(event) => onChange(event.target.value)} /></label>
  const textAreaField = (label: string, value: string, onChange: (value: string) => void, maxLength: number) => <label className="block min-w-0 text-sm font-medium text-slate-700 dark:text-slate-200">{label}<textarea className={`${input} min-h-24 resize-y`} maxLength={maxLength} value={value} onChange={(event) => onChange(event.target.value)} /></label>
  const imageField = (label: string, value: string, onChange: (value: string) => void, key: string) => <label className="block min-w-0 text-sm font-medium text-slate-700 dark:text-slate-200">{label}<input className={input} type="url" value={value} placeholder="https://… or upload below" onChange={(event) => onChange(event.target.value)} /><input className="mt-2 block w-full text-xs" type="file" accept="image/jpeg,image/png,image/webp" disabled={Boolean(uploading)} aria-label={t("Upload image", "ছবি আপলোড করুন")} onChange={(event) => { const file = event.target.files?.[0]; event.currentTarget.value = ""; if (file) void uploadImage(file, key, onChange) }} /></label>
  async function uploadImage(file: File, key: string, onChange: (url: string) => void) {
    setUploading(key)
    setUploadError("")
    try {
      const form = new FormData()
      form.set("file", file)
      form.set("purpose", "public-profile")
      const response = await fetch("/api/admin/site-images", { method: "POST", body: form })
      const result = await response.json()
      if (!response.ok || typeof result.url !== "string") throw new Error(result.error || t("Image upload failed.", "ছবি আপলোড করা যায়নি।"))
      onChange(result.url)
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
      {settings.instructors.map((person, index) => <fieldset key={person.id} className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><legend className="px-1 text-xs font-bold text-slate-500">{t("Instructor", "শিক্ষক")} {index + 1}</legend><div className="flex gap-2"><Button type="button" variant="outline" aria-label={t("Move up", "উপরে নিন")} onClick={() => reorder(settings.instructors, person.id, -1, (instructors) => updateSettings((current) => ({ ...current, instructors })))} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button><Button type="button" variant="outline" aria-label={t("Move down", "নিচে নিন")} onClick={() => reorder(settings.instructors, person.id, 1, (instructors) => updateSettings((current) => ({ ...current, instructors })))} disabled={index === settings.instructors.length - 1}><ArrowDown className="h-4 w-4" /></Button><Button type="button" variant="outline" className="ml-auto text-red-700" onClick={() => updateSettings((current) => ({ ...current, instructors: current.instructors.filter((item) => item.id !== person.id) }))}><Trash2 className="mr-2 h-4 w-4" />{t("Remove", "সরান")}</Button></div><div className="grid gap-3 sm:grid-cols-2">
        {field(t("English full name", "ইংরেজি পূর্ণ নাম"), person.nameEn, (nameEn) => setInstructor(person.id, { nameEn }), { required: true })}
        {field(t("Bengali full name", "বাংলা পূর্ণ নাম"), person.nameBn, (nameBn) => setInstructor(person.id, { nameBn }))}
        {field(t("Public profile URL slug", "প্রোফাইল URL স্লাগ"), person.slug, (slug) => setInstructor(person.id, { slug: slug.toLowerCase().replace(/[^a-z0-9-]/g, "-") }), { required: true, placeholder: "instructor-name" })}
        {imageField(t("Profile photo URL", "প্রোফাইল ছবির URL"), person.imageUrl, (imageUrl) => setInstructor(person.id, { imageUrl }), `instructor-${person.id}`)}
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
        {field("Email", person.email, (email) => setInstructor(person.id, { email }), { type: "email" })}
        {field("WhatsApp URL", person.whatsappUrl, (whatsappUrl) => setInstructor(person.id, { whatsappUrl }), { type: "url" })}
      </div>
      <fieldset className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700"><legend className="px-1 text-xs font-semibold text-slate-600 dark:text-slate-300">{t("Associated published courses", "সংশ্লিষ্ট প্রকাশিত কোর্স")}</legend>{courses.filter((course) => course.published !== false).length ? courses.filter((course) => course.published !== false).map((course) => <label key={course.id} className="flex min-h-11 items-center gap-2 text-sm text-slate-700 dark:text-slate-200"><input type="checkbox" className="h-4 w-4 accent-amber-600" checked={person.courseIds.includes(course.id)} onChange={(event) => setInstructor(person.id, { courseIds: event.target.checked ? [...new Set([...person.courseIds, course.id])] : person.courseIds.filter((id) => id !== course.id) })} />{course.title}</label>) : <p className="text-sm text-slate-500">{t("No published courses are available to link.", "লিংক করার মতো প্রকাশিত কোর্স নেই।")}</p>}</fieldset>
      <fieldset className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700"><legend className="px-1 text-xs font-semibold text-slate-600 dark:text-slate-300">{t("Associated published books", "সংশ্লিষ্ট প্রকাশিত বই")}</legend>{settings.books.filter((book) => book.published).length ? settings.books.filter((book) => book.published).map((book) => <label key={book.id} className="flex min-h-11 items-center gap-2 text-sm text-slate-700 dark:text-slate-200"><input type="checkbox" className="h-4 w-4 accent-amber-600" checked={person.bookIds.includes(book.id)} onChange={(event) => setInstructor(person.id, { bookIds: event.target.checked ? [...new Set([...person.bookIds, book.id])] : person.bookIds.filter((id) => id !== book.id) })} />{book.title}</label>) : <p className="text-sm text-slate-500">{t("No published books are available to link.", "লিংক করার মতো প্রকাশিত বই নেই।")}</p>}</fieldset>
      <div className="grid gap-1 sm:grid-cols-2">{check(t("I have consent to publish these contact details", "এই যোগাযোগের তথ্য প্রকাশের সম্মতি আছে"), person.contactConsent, (contactConsent) => setInstructor(person.id, { contactConsent }))}{check(t("Publish this profile", "এই পরিচিতি প্রকাশ করুন"), person.published, (published) => setInstructor(person.id, { published }))}{check(t("Featured profile", "বিশেষভাবে দেখান"), person.featured, (featured) => setInstructor(person.id, { featured }))}</div></fieldset>)}
      {!settings.instructors.length ? <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">{t("No instructor profiles configured.", "কোনো শিক্ষক পরিচিতি যোগ করা হয়নি।")}</p> : null}
    </section>
    <section className="space-y-4 rounded-2xl border border-slate-200 p-5 dark:border-slate-700 sm:p-6" aria-labelledby="admin-facebook-title">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 id="admin-facebook-title" className="font-bold text-slate-950 dark:text-white">Facebook Pages &amp; Groups</h3><p className="mt-1 max-w-3xl text-sm text-slate-500">{t("Manual, verified public information only. Private groups and their member data are never displayed; no scraping or visitor API calls are used.", "শুধু যাচাইকৃত প্রকাশ্য তথ্য দিন। ব্যক্তিগত গ্রুপ বা সদস্যসংখ্যা দেখানো হবে না; scraping বা দর্শকভিত্তিক API কল নেই।")}</p></div><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => addEntry("PAGE")}><Plus className="mr-2 h-4 w-4" />{t("Add Page", "পেজ যোগ করুন")}</Button><Button type="button" variant="outline" onClick={() => addEntry("GROUP")}><Plus className="mr-2 h-4 w-4" />{t("Add Group", "গ্রুপ যোগ করুন")}</Button></div></div>
      {check(t("Show Facebook community section on About", "About পাতায় Facebook কমিউনিটি দেখান"), settings.facebookCommunityEnabled, (facebookCommunityEnabled) => updateSettings((current) => ({ ...current, facebookCommunityEnabled })) )}
      {settings.facebookCommunity.map((entry, index) => <fieldset key={entry.id} className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><legend className="px-1 text-xs font-bold text-slate-500">{entry.type === "PAGE" ? "Facebook Page" : "Facebook Group"} {index + 1}</legend><div className="flex gap-2"><Button type="button" variant="outline" aria-label={t("Move up", "উপরে নিন")} onClick={() => reorder(settings.facebookCommunity, entry.id, -1, (facebookCommunity) => updateSettings((current) => ({ ...current, facebookCommunity })))} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button><Button type="button" variant="outline" aria-label={t("Move down", "নিচে নিন")} onClick={() => reorder(settings.facebookCommunity, entry.id, 1, (facebookCommunity) => updateSettings((current) => ({ ...current, facebookCommunity })))} disabled={index === settings.facebookCommunity.length - 1}><ArrowDown className="h-4 w-4" /></Button><Button type="button" variant="outline" className="ml-auto text-red-700" onClick={() => updateSettings((current) => ({ ...current, facebookCommunity: current.facebookCommunity.filter((item) => item.id !== entry.id) }))}><Trash2 className="mr-2 h-4 w-4" />{t("Remove", "সরান")}</Button></div><div className="grid gap-3 sm:grid-cols-2">
        {field("Facebook Page/Group ID (optional)", entry.externalId, (externalId) => setCommunity(entry.id, { externalId }))}
        {field(t("English name", "ইংরেজি নাম"), entry.nameEn, (nameEn) => setCommunity(entry.id, { nameEn }), { required: true })}
        {field(t("Bengali name", "বাংলা নাম"), entry.nameBn, (nameBn) => setCommunity(entry.id, { nameBn }))}
        {field(t("Official Facebook URL", "অফিশিয়াল Facebook URL"), entry.url, (url) => setCommunity(entry.id, { url }), { type: "url", required: true })}
        {field(t("Short description (English)", "সংক্ষিপ্ত বিবরণ (ইংরেজি)"), entry.descriptionEn, (descriptionEn) => setCommunity(entry.id, { descriptionEn }))}
        {field(t("Short description (Bengali)", "সংক্ষিপ্ত বিবরণ (বাংলা)"), entry.descriptionBn, (descriptionBn) => setCommunity(entry.id, { descriptionBn }))}
        {imageField(t("Profile image URL", "প্রোফাইল ছবির URL"), entry.profileImageUrl, (profileImageUrl) => setCommunity(entry.id, { profileImageUrl }), `facebook-profile-${entry.id}`)}
        {imageField(t("Cover image URL", "কভার ছবির URL"), entry.coverImageUrl, (coverImageUrl) => setCommunity(entry.id, { coverImageUrl }), `facebook-cover-${entry.id}`)}
        {entry.type === "PAGE" ? field(t("Verified follower count", "যাচাইকৃত অনুসারী সংখ্যা"), entry.followerCount?.toString() ?? "", (value) => setCommunity(entry.id, { followerCount: value === "" ? null : Number(value) }), { type: "number" }) : null}
        {entry.type === "GROUP" && !entry.isPrivateGroup ? field(t("Verified member count", "যাচাইকৃত সদস্যসংখ্যা"), entry.memberCount?.toString() ?? "", (value) => setCommunity(entry.id, { memberCount: value === "" ? null : Number(value) }), { type: "number" }) : null}
      </div><div className="grid gap-1 sm:grid-cols-2">{check(t("I verified the displayed count now", "দেখানো সংখ্যাটি এখন যাচাই করেছি"), Boolean(entry.statisticsVerifiedAt), (verified) => setCommunity(entry.id, { statisticsVerifiedAt: verified ? new Date().toISOString() : null, ...(verified ? {} : { followerCount: null, memberCount: null }) }))}{entry.type === "GROUP" ? check(t("This is a private group (not shown publicly)", "এটি ব্যক্তিগত গ্রুপ (প্রকাশ্যে দেখানো হবে না)"), entry.isPrivateGroup, (isPrivateGroup) => setCommunity(entry.id, { isPrivateGroup, memberCount: null, statisticsVerifiedAt: isPrivateGroup ? null : entry.statisticsVerifiedAt })) : null}{check(t("Featured", "বিশেষভাবে দেখান"), entry.featured, (featured) => setCommunity(entry.id, { featured }))}{check(t("Enabled on the public page", "প্রকাশ্য পাতায় চালু"), entry.enabled, (enabled) => setCommunity(entry.id, { enabled }))}</div><p className="text-xs text-slate-500">{entry.statisticsVerifiedAt ? `${t("Count marked verified", "সংখ্যা যাচাই করা হয়েছে")}: ${new Date(entry.statisticsVerifiedAt).toLocaleString(bn ? "bn-BD" : "en-GB")}` : t("Leave counts blank until verified through an authorized source.", "অনুমোদিত উৎসে যাচাই না করা পর্যন্ত সংখ্যা ফাঁকা রাখুন।")}</p></fieldset>)}
      {!settings.facebookCommunity.length ? <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">{t("No Facebook pages or groups configured.", "Facebook পেজ বা গ্রুপ যোগ করা হয়নি।")}</p> : null}
    </section>
  </>
}
