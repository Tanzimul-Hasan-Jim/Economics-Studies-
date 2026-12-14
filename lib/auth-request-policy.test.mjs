import assert from "node:assert/strict"
import test from "node:test"
import {
  getLoginRestriction,
  getLoginDestination,
  isConfiguredBootstrapAdminEmail,
  loginCredentialsSchema,
  publicRegistrationSchema,
} from "./auth-request-policy.ts"

const now = new Date("2026-12-15T00:00:00.000Z")

test("login credentials ignore role values supplied by a client", () => {
  for (const role of ["STUDENT", "ADMIN", "OWNER"]) {
    const result = loginCredentialsSchema.safeParse({ email: "admin@example.test", password: "a-long-password", role })
    assert.equal(result.success, true)
    assert.deepEqual(result.data, { email: "admin@example.test", password: "a-long-password" })
  }
})

test("public registration strips a requested admin role and contains only student fields", () => {
  const result = publicRegistrationSchema.safeParse({
    name: "QA Student",
    email: "student@example.test",
    phoneNumber: "+8801555555555",
    password: "a-long-registration-password",
    role: "ADMIN",
    accountStatus: "APPROVED",
  })
  assert.equal(result.success, true)
  assert.deepEqual(result.data, {
    name: "QA Student",
    email: "student@example.test",
    phoneNumber: "+8801555555555",
    password: "a-long-registration-password",
  })
})

test("bootstrap admin provisioning is triggered by the configured email, never a client role", () => {
  assert.equal(isConfiguredBootstrapAdminEmail(" Owner@Example.Test ", "owner@example.test"), true)
  assert.equal(isConfiguredBootstrapAdminEmail("student@example.test", "owner@example.test"), false)
  assert.equal(isConfiguredBootstrapAdminEmail("owner@example.test", undefined), false)
})

test("dashboard destination is selected from the database role and confines requested paths to this site", () => {
  assert.equal(getLoginDestination("STUDENT", null, "https://bdeconomics.com"), "/dashboard")
  assert.equal(getLoginDestination("ADMIN", "/dashboard", "https://bdeconomics.com"), "/admin")
  assert.equal(getLoginDestination("STUDENT", "/courses?class=HSC#catalog", "https://bdeconomics.com"), "/courses?class=HSC#catalog")
  assert.equal(getLoginDestination("STUDENT", "/admin", "https://bdeconomics.com"), "/dashboard")
  assert.equal(getLoginDestination("STUDENT", "https://attacker.example/", "https://bdeconomics.com"), "/dashboard")
  assert.equal(getLoginDestination("STUDENT", "//attacker.example/", "https://bdeconomics.com"), "/dashboard")
})

test("database role and account status preserve existing login approval rules", () => {
  assert.equal(getLoginRestriction({ role: "STUDENT", accountStatus: "APPROVED" }, now), null)
  assert.equal(getLoginRestriction({ role: "ADMIN", accountStatus: "APPROVED" }, now), null)
  assert.equal(getLoginRestriction({ role: "STUDENT", accountStatus: "PENDING" }, now), null)
  assert.equal(getLoginRestriction({ role: "STUDENT", accountStatus: "REJECTED" }, now), "NOT_APPROVED")
  assert.equal(getLoginRestriction({ role: "ADMIN", accountStatus: "PENDING" }, now), "NOT_APPROVED")
  assert.equal(getLoginRestriction({ role: "STUDENT", accountStatus: "APPROVED", suspendedUntil: new Date(now.getTime() + 1000) }, now), "SUSPENDED")
})
