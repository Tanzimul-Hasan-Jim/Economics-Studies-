import assert from "node:assert/strict"
import test from "node:test"
import { canManageAdminAccount, canManageAdminAccounts, isMainAdminUser, MAIN_ADMIN_USER_ID } from "./main-admin-policy.ts"

const mainId = MAIN_ADMIN_USER_ID
const otherId = "4c7838a7-8a49-4b83-a4d8-2b746ce2a4d1"

test("Main Admin authority is matched by immutable user ID", () => {
  assert.equal(isMainAdminUser(mainId, mainId), true)
  assert.equal(isMainAdminUser(mainId.toUpperCase(), mainId), true)
  assert.equal(isMainAdminUser(otherId, mainId), false)
})

test("invalid Main Admin IDs fail closed", () => {
  assert.equal(canManageAdminAccounts(mainId, ""), false)
  assert.equal(canManageAdminAccounts(mainId, "mdshohelranaeconomics86@gmail.com"), false)
  assert.equal(canManageAdminAccounts("not-a-user-id", mainId), false)
})

test("the Super Admin cannot remove or change their own authority", () => {
  assert.equal(canManageAdminAccount(mainId, mainId, mainId), false)
  assert.equal(canManageAdminAccount(mainId, mainId, otherId), false)
  assert.equal(canManageAdminAccount(mainId, otherId, mainId), true)
  assert.equal(canManageAdminAccount(otherId, mainId, mainId), false)
})
