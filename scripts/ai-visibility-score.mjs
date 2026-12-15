#!/usr/bin/env node

import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"

export function scoreAiVisibility(input) {
  if (!input || typeof input !== "object" || !Array.isArray(input.results) || input.results.length === 0) {
    throw new Error("Input must contain a non-empty results array.")
  }
  const results = input.results.map((result, index) => {
    if (!result || typeof result !== "object") throw new Error(`Result ${index + 1} must be an object.`)
    for (const key of ["provider", "queryId", "locale"]) {
      if (typeof result[key] !== "string" || !result[key].trim()) throw new Error(`Result ${index + 1} is missing ${key}.`)
    }
    for (const key of ["brandRecognized", "recommended"]) {
      if (typeof result[key] !== "boolean") throw new Error(`Result ${index + 1}.${key} must be boolean.`)
    }
    if (!Number.isInteger(result.factualAccuracy) || result.factualAccuracy < 0 || result.factualAccuracy > 4) {
      throw new Error(`Result ${index + 1}.factualAccuracy must be an integer from 0 to 4.`)
    }
    if (!Array.isArray(result.citations ?? []) || !Array.isArray(result.competitorMentions ?? []) || !Array.isArray(result.unsupportedClaims ?? [])) {
      throw new Error(`Result ${index + 1} citations, competitorMentions, and unsupportedClaims must be arrays.`)
    }
    const officialCitation = (result.citations ?? []).some((citation) => {
      try { return new URL(citation).hostname === "bdeconomics.com" || new URL(citation).hostname.endsWith(".bdeconomics.com") } catch { return false }
    })
    return { ...result, officialCitation }
  })
  const count = results.length
  const rate = (predicate) => Number((results.filter(predicate).length / count).toFixed(4))
  const meanAccuracy = Number((results.reduce((sum, result) => sum + result.factualAccuracy, 0) / count).toFixed(2))
  const dimensions = {
    brandRecognitionRate: rate((result) => result.brandRecognized),
    relevantRecommendationRate: rate((result) => result.recommended),
    officialCitationRate: rate((result) => result.officialCitation),
    factualAccuracyMeanOutOf4: meanAccuracy,
    competitorMentionRate: rate((result) => (result.competitorMentions ?? []).length > 0),
    unsupportedClaimCaseRate: rate((result) => (result.unsupportedClaims ?? []).length > 0),
  }
  const groups = (field) => Object.fromEntries([...new Set(results.map((result) => result[field]))].sort().map((key) => {
    const group = results.filter((result) => result[field] === key)
    return [key, {
      cases: group.length,
      brandRecognitionRate: Number((group.filter((result) => result.brandRecognized).length / group.length).toFixed(4)),
      officialCitationRate: Number((group.filter((result) => result.officialCitation).length / group.length).toFixed(4)),
      factualAccuracyMeanOutOf4: Number((group.reduce((sum, result) => sum + result.factualAccuracy, 0) / group.length).toFixed(2)),
    }]
  }))
  return {
    schemaVersion: 1,
    scoredAt: new Date().toISOString(),
    source: "manual public-product observations; no AI/search API was called by this scorer",
    cases: count,
    dimensions,
    byProvider: groups("provider"),
    byLocale: groups("locale"),
    results,
    interpretation: "Descriptive trend only. Results depend on product, model, region, account, search mode, personalization, and date; they are not rankings or endorsement claims.",
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  if (args.length !== 2 || args[0] !== "--input") {
    console.error("Usage: node scripts/ai-visibility-score.mjs --input docs/seo/ai-visibility-results.json")
    process.exitCode = 2
  } else {
    try {
      const input = JSON.parse(await readFile(args[1], "utf8"))
      console.log(JSON.stringify(scoreAiVisibility(input), null, 2))
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error))
      process.exitCode = 1
    }
  }
}
