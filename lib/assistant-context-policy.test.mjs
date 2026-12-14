import test from "node:test"
import assert from "node:assert/strict"
import { getAssistantContextNeeds } from "./assistant-context-policy.ts"

test("assistant context policy omits unrelated context and detects relevant domains", () => {
  assert.deepEqual(getAssistantContextNeeds([{ content: "Explain the multiplier effect" }]), {
    learningPlans: false, assignments: false, announcements: false,
    books: false, homepage: false, payments: false,
  })
  const needs = getAssistantContextNeeds([
    { content: "What is the deadline for my assignment?" },
    { content: "Also, বইয়ের দাম কত?" },
  ])
  assert.equal(needs.assignments, true)
  assert.equal(needs.books, true)
  assert.equal(needs.payments, true)
})

test("assistant context policy recognizes Bengali course-plan and notice questions", () => {
  const needs = getAssistantContextNeeds([{ content: "কোর্সের সিলেবাস আর আগামী নোটিশ কী?" }])
  assert.equal(needs.learningPlans, true)
  assert.equal(needs.announcements, true)
})

test("instructor and Facebook community questions use cached public homepage context", () => {
  assert.equal(getAssistantContextNeeds([{ content: "Who are the instructors and Facebook groups?" }]).homepage, true)
  assert.equal(getAssistantContextNeeds([{ content: "আমাদের শিক্ষক ও ফেসবুক কমিউনিটি কোথায়?" }]).homepage, true)
})
