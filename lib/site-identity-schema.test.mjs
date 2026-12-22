import test from "node:test"
import assert from "node:assert/strict"
import { buildSiteIdentityJsonLd } from "./site-identity-schema.ts"

test("site identity uses the distinct current brand and Bangladesh education focus", () => {
  const [organization, website] = buildSiteIdentityJsonLd({
    siteUrl: "https://bdeconomics.com",
    logoUrl: "/icon.svg",
    youtubeUrls: ["https://www.youtube.com/@economicsstudies2046"],
  })
  assert.deepEqual(organization["@type"], ["Organization", "EducationalOrganization"])
  assert.equal(organization.name, "BD Economics")
  assert.match(organization.description, /SSC, HSC, Honours and Masters/)
  assert.equal(organization.areaServed.name, "Bangladesh")
  assert.equal(organization.logo.url, "https://bdeconomics.com/icon.svg")
  assert.deepEqual(organization.sameAs, ["https://www.youtube.com/@economicsstudies2046"])
  assert.equal(website.name, "BD Economics")
  assert.match(website.description, /SSC, HSC, Honours and Masters/)
  assert.equal(website.publisher["@id"], organization["@id"])
  assert.equal("alternateName" in organization, false)
  assert.equal("alternateName" in website, false)
})

test("site identity excludes malformed, insecure and unrelated profiles", () => {
  const [organization] = buildSiteIdentityJsonLd({
    siteUrl: "https://bdeconomics.com",
    youtubeUrls: ["http://youtube.com/@insecure", "https://youtube.com.evil.test/channel"],
    facebookUrls: ["https://facebook.com/bdeconomics", "https://example.com/not-our-page"],
  })
  assert.deepEqual(organization.sameAs, ["https://facebook.com/bdeconomics"])
})
