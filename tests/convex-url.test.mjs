import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isValidConvexUrl } from '../lib/convex-url.ts'

test('accepts HTTPS deployments in every environment', () => {
  assert.equal(isValidConvexUrl('https://example.convex.cloud', false), true)
  assert.equal(isValidConvexUrl('https://example.convex.cloud', true), true)
})

test('accepts only local HTTP deployments in development', () => {
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    assert.equal(isValidConvexUrl(`http://${host}:3210`, true), true)
    assert.equal(isValidConvexUrl(`http://${host}:3210`, false), false)
  }
  assert.equal(isValidConvexUrl('http://example.com', true), false)
  assert.equal(isValidConvexUrl('http://localhost.example.com', true), false)
})

test('rejects invalid URLs and unsupported schemes', () => {
  for (const url of [undefined, '', 'not-a-url', 'ftp://localhost']) {
    assert.equal(isValidConvexUrl(url, true), false)
    assert.equal(isValidConvexUrl(url, false), false)
  }
})
