import en from "./i18n/messages/en.ts"
import bn from "./i18n/messages/bn.ts"

export type AssistantBrandLanguage = "bn" | "en"
export type AssistantPublicChannel = { name: string; url: string }
export type AssistantBrandContext = { officialYoutube?: AssistantPublicChannel[] }

const identityQuestion = /\b(?:who are you|what(?:'s| is) your name|what are you called|what platform is this|what is bd economics|tell me about bd economics|is this economics studies|are you economics studies)\b|\b(?:tumi ke|tomar nam ki|apnar nam ki|eta kon platform|bd economics ki)\b|(?:\u0986\u09aa\u09a8\u09bf \u0995\u09c7|\u09a4\u09c1\u09ae\u09bf \u0995\u09c7|\u09a4\u09cb\u09ae\u09be\u09b0 \u09a8\u09be\u09ae \u0995\u09c0|\u0986\u09aa\u09a8\u09be\u09b0 \u09a8\u09be\u09ae \u0995\u09c0|\u098f\u099f\u09be \u0995\u09cb\u09a8 \u09aa\u09cd\u09b2\u09cd\u09af\u09be\u099f\u09ab\u09b0\u09cd\u09ae|\u09ac\u09bf\u09a1\u09bf \u0987\u0995\u09cb\u09a8\u09ae\u09bf\u0995\u09cd\u09b8 \u0995\u09c0)/iu
const historicalBrand = /economics\s+studies|\u0987\u0995\u09cb\u09a8\u09ae\u09bf\u0995\u09cd\u09b8\s+\u09b8\u09cd\u099f\u09be\u09a1\u09bf\u099c/iu
const youtubeQuestion = /youtube|channel|\u099a\u09cd\u09af\u09be\u09a8\u09c7\u09b2|\u0987\u0989\u099f\u09bf\u0989\u09ac/iu

export function isHistoricalBrandChannelQuestion(question: string) {
  return historicalBrand.test(question) && youtubeQuestion.test(question)
}

/** Return an authoritative localized identity answer without calling Gemini. */
export function buildAssistantBrandIdentityAnswer(
  question: string,
  language: AssistantBrandLanguage,
  context: AssistantBrandContext = {},
): string | null {
  if (isHistoricalBrandChannelQuestion(question)) {
    const channel = context.officialYoutube?.find((entry) => /economics\s+studies/i.test(entry.name))
    if (channel) return language === "bn"
      ? bn["assistant.youtubeIdentityAnswer"].replace("{{channelUrl}}", channel.url)
      : en["assistant.youtubeIdentityAnswer"].replace("{{channelUrl}}", channel.url)
  }
  if (!identityQuestion.test(question)) return null
  return language === "bn" ? bn["assistant.identityAnswer"] : en["assistant.identityAnswer"]
}
