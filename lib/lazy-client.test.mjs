import test from "node:test"
import assert from "node:assert/strict"
import { createLazyClient } from "./lazy-client.ts"

test("lazy client does not initialize its backing client until first property access", () => {
  let creations = 0
  const target = { value: 42, getValue() { return this.value } }
  const proxy = createLazyClient(() => { creations += 1; return target })

  assert.equal(creations, 0)
  assert.equal(proxy.value, 42)
  assert.equal(creations, 1)
  assert.equal(proxy.getValue(), 42)
  assert.equal(creations, 1)
})
