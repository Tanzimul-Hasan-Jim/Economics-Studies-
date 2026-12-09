import { getRuntimeMode } from "./runtime-safety.ts"

/** Keep Preview AI isolated from the Production Gemini credential by default. */
export function getAssistantApiKey(env: NodeJS.ProcessEnv = process.env) {
  const mode = getRuntimeMode(env)
  if (mode === "production") return env.GEMINI_API_KEY?.trim() || null
  if (mode === "preview" && env.GEMINI_PREVIEW_ENABLED?.trim().toLowerCase() === "true") {
    return env.GEMINI_PREVIEW_API_KEY?.trim() || null
  }
  return null
}

/** Preview is fixed to the existing lightweight model; production configuration stays unchanged. */
export function getAssistantModel(env: NodeJS.ProcessEnv = process.env) {
  if (getRuntimeMode(env) === "preview") return "gemini-3.5-flash-lite"
  return env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite"
}
