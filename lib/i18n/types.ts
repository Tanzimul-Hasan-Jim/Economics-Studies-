export type Language = "en" | "bn"
export type LocalizedText = { en?: string; bn?: string }
export type LocalizedValue = string | LocalizedText

export function resolveLocalizedField(
  localized: LocalizedText | null | undefined,
  language: Language,
  base?: string | null,
  fallback = "",
): string {
  const selected = localized?.[language]?.trim()
  if (selected) return selected
  const alternative = localized?.[language === "en" ? "bn" : "en"]?.trim()
  if (alternative) return alternative
  return base?.trim() || fallback
}
