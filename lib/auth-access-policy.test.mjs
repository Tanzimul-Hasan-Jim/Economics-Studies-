import assert from "node:assert/strict"
import test from "node:test"

import { isAccountAuthenticationAllowed } from "./auth-access-policy.ts"

test("approved admins can authenticate", () => {
  assert.equal(isAccountAuthenticationAllowed({ role: "ADMIN", accountStatus: "APPROVED" }), true)
})

test("rejected admins cannot use existing sessions, create sessions, or recover credentials", () => {
  assert.equal(isAccountAuthenticationAllowed({ role: "ADMIN", accountStatus: "REJECTED" }), false)
})

test("pending admins cannot authenticate or request password recovery", () => {
  assert.equal(isAccountAuthenticationAllowed({ role: "ADMIN", accountStatus: "PENDING" }), false)
})

test("rejected students remain unable to authenticate", () => {
  assert.equal(isAccountAuthenticationAllowed({ role: "STUDENT", accountStatus: "REJECTED" }), false)
})

test("pending students retain the existing account approval workflow", () => {
  assert.equal(isAccountAuthenticationAllowed({ role: "STUDENT", accountStatus: "PENDING" }), true)
})

test("missing account records are denied", () => {
  assert.equal(isAccountAuthenticationAllowed(null), false)
})
