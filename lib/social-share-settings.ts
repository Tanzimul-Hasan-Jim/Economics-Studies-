import { z } from "zod"

export const defaultSocialShareSettings = {
  imageUrl: "",
  titleEn: "BD Economics | Learn Economics • Think Beyond",
  titleBn: "বিডি ইকোনমিক্স | অর্থনীতি শিখুন, এগিয়ে যান",
  descriptionEn: "Economics courses, video lessons, MCQ practice, and books for students in Bangladesh.",
  descriptionBn: "বাংলাদেশের শিক্ষার্থীদের জন্য অর্থনীতির কোর্স, ভিডিও ক্লাস, MCQ অনুশীলন ও বই।",
}

export const socialShareSettingsSchema = z.object({
  imageUrl: z.string().trim().max(500).default("")
    .refine((value) => !value || /^\/api\/site-images\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(value), "Upload a valid social preview image."),
  titleEn: z.string().trim().max(200).default(defaultSocialShareSettings.titleEn),
  titleBn: z.string().trim().max(200).default(defaultSocialShareSettings.titleBn),
  descriptionEn: z.string().trim().max(300).default(defaultSocialShareSettings.descriptionEn),
  descriptionBn: z.string().trim().max(300).default(defaultSocialShareSettings.descriptionBn),
}).default(defaultSocialShareSettings)

/** Cached landing JSON may predate this field, so normalize on every cache read. */
export function normalizeSocialShareSettings(value: unknown) {
  return socialShareSettingsSchema.parse(value)
}
