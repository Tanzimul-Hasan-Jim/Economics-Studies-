export type AssistantLanguage = "en" | "bn" | "auto"
export type ResolvedAssistantLanguage = "en" | "bn"

const bengaliScript = /[\u0980-\u09ff]/
const banglishWords = new Set([
  "ami", "amar", "amake", "apni", "tumi", "tomar", "kemon", "keno", "ki", "kivabe", "kibhabe",
  "bujhi", "bujhao", "bolo", "bolun", "likho", "chai", "lagbe", "porbo", "pora", "orthoniti",
  "bangla", "ingreji", "shikhte", "shikhi", "proshno", "uttor", "bujhte", "korbo", "koro", "korun",
])

function explicitLanguageRequest(text: string): ResolvedAssistantLanguage | null {
  const normalized = text.toLocaleLowerCase()
  if (/(?:in|answer in|reply in|write in)\s+(?:bengali|bangla)|\u09ac\u09be\u0982\u09b2\u09be(?:\u09df|\u09a4\u09c7| \u09ad\u09be\u09b7\u09be\u09df)/u.test(normalized)) return "bn"
  if (/(?:in|answer in|reply in|write in)\s+english|\u0987\u0982\u09b0\u09c7\u099c\u09bf(?:\u09a4\u09c7| \u09ad\u09be\u09b7\u09be\u09df)/u.test(normalized)) return "en"
  return null
}

function inferLanguage(text: string): ResolvedAssistantLanguage {
  if (bengaliScript.test(text)) return "bn"
  const words = text.toLocaleLowerCase().match(/[a-z]+/g) ?? []
  return words.some((word) => banglishWords.has(word)) ? "bn" : "en"
}

export function resolveAssistantLanguage(
  requested: AssistantLanguage | undefined,
  messages: Array<{ role: "user" | "assistant"; content: string }>,
): ResolvedAssistantLanguage {
  const latestUserMessage = [...messages].reverse().find((message) => message.role === "user")?.content ?? ""
  return explicitLanguageRequest(latestUserMessage) ?? (requested === "auto" || !requested ? inferLanguage(latestUserMessage) : requested)
}

export function assistantLanguageInstruction(language: ResolvedAssistantLanguage) {
  if (language === "bn") {
    return "LANGUAGE CONTRACT: Write the entire answer in natural, clear Bengali script. Translate all headings, notes, summaries, explanations, quiz questions, answer explanations, and learning instructions into Bengali. Do not leave English template headings or sentences untranslated. Keep standard economics terms, equations, symbols, and proper names in English only where that is clearer, and explain them in Bengali. If the learner explicitly asks for English in their latest message, follow that request."
  }
  return "LANGUAGE CONTRACT: Write the entire answer in clear English, including headings, notes, summaries, explanations, quiz questions, answer explanations, and learning instructions. If the learner explicitly asks for Bengali in their latest message, follow that request."
}
