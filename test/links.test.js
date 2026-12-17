import assert from 'node:assert/strict'
import { test } from 'node:test'

import { applyTopUpLinks, topUpUrlFor } from '../host/quota.js'

const DEEPSEEK = 'https://platform.deepseek.com/top_up'
const OPENROUTER = 'https://openrouter.ai/settings/credits'

function assertHttps(url, label) {
  assert.equal(typeof url, 'string', `${label} must be a string`)
  const parsed = new URL(url)
  assert.equal(parsed.protocol, 'https:', `${label} must be https`)
  assert.equal(parsed.hostname.includes('..'), false)
}

test('deepseek kinds all point at the official top-up page', () => {
  for (const kind of ['deepseek-account', 'deepseek-api-key', 'deepseek-compatible']) {
    assert.equal(topUpUrlFor(kind), DEEPSEEK)
  }
  assert.equal(topUpUrlFor('deepseek-compatible', 'https://api.deepseek.com/v1'), DEEPSEEK)
})

test('openrouter points at the credits settings page', () => {
  assert.equal(topUpUrlFor('openrouter'), OPENROUTER)
  assert.equal(topUpUrlFor('openrouter', 'https://openrouter.ai/api/v1'), OPENROUTER)
  assert.equal(topUpUrlFor('openrouter', 'https://eu.openrouter.ai/api/v1'), OPENROUTER)
})

test('moonshot follows the configured region', () => {
  assert.equal(topUpUrlFor('moonshot', 'https://api.moonshot.cn/v1'), 'https://platform.kimi.com/console/account')
  assert.equal(topUpUrlFor('moonshot', 'https://api.moonshot.ai/v1'), 'https://platform.kimi.ai/console/account')
  // An unparseable or http base URL falls back to the cn console rather than guessing.
  assert.equal(topUpUrlFor('moonshot', 'not a url'), 'https://platform.kimi.com/console/account')
  assert.equal(topUpUrlFor('moonshot'), 'https://platform.kimi.com/console/account')
})

test('siliconflow follows the configured region', () => {
  assert.equal(topUpUrlFor('siliconflow', 'https://api.siliconflow.cn/v1'), 'https://cloud.siliconflow.cn/expensebill')
  assert.equal(topUpUrlFor('siliconflow', 'https://api.siliconflow.com/v1'), 'https://cloud.siliconflow.com/expensebill')
})

test('minimax-code follows the agent host region', () => {
  assert.equal(topUpUrlFor('minimax-code', 'https://agent.minimax.cn/v1'), 'https://platform.minimax.cn/console/plan')
  assert.equal(topUpUrlFor('minimax-code', 'https://agent.minimax.io/v1'), 'https://platform.minimax.io/console/plan')
  // The international console serves the plan page from the cn host.
  assert.equal(topUpUrlFor('minimax-code', 'https://agent.minimaxi.com/v1'), 'https://platform.minimax.cn/console/plan')
  assert.equal(topUpUrlFor('minimax-code', 'https://api.minimax.cn/v1'), undefined)
  assert.equal(topUpUrlFor('minimax-code', 'http://agent.minimax.cn/v1'), undefined)
  assert.equal(topUpUrlFor('minimax-code'), undefined)
})

test('unknown kinds get no link instead of a guessed one', () => {
  assert.equal(topUpUrlFor('unknown'), undefined)
  assert.equal(topUpUrlFor(undefined), undefined)
  assert.equal(topUpUrlFor('local'), undefined)
})

test('every known top-up page is an https url', () => {
  const cases = [
    ['deepseek-account'],
    ['deepseek-api-key'],
    ['deepseek-compatible', 'https://api.deepseek.com/v1'],
    ['openrouter', 'https://openrouter.ai/api/v1'],
    ['moonshot', 'https://api.moonshot.cn/v1'],
    ['moonshot', 'https://api.moonshot.ai/v1'],
    ['siliconflow', 'https://api.siliconflow.cn/v1'],
    ['siliconflow', 'https://api.siliconflow.com/v1'],
    ['minimax-code', 'https://agent.minimax.cn/v1'],
    ['minimax-code', 'https://agent.minimax.io/v1'],
    ['minimax-code', 'https://agent.minimaxi.com/v1'],
  ]
  for (const [kind, baseURL] of cases) {
    assertHttps(topUpUrlFor(kind, baseURL), `${kind} ${baseURL ?? ''}`.trim())
  }
})

test('links are attached from the candidate that owns the card', () => {
  const providers = [
    { id: 'p1', kind: 'openrouter', status: 'ready' },
    { id: 'p2', kind: 'minimax-code', status: 'failed', error: { code: 'unauthorized' } },
    { id: 'p3', kind: 'deepseek-api-key', status: 'ready' },
  ]
  const candidates = [
    { id: 'p1', kind: 'openrouter', baseURL: 'https://openrouter.ai/api/v1' },
    { id: 'p2', kind: 'minimax-code', baseURL: 'https://agent.minimax.io/v1' },
  ]

  const result = applyTopUpLinks(providers, candidates)

  assert.equal(result, providers)
  assert.deepEqual(providers[0].links, { topUpUrl: OPENROUTER })
  assert.deepEqual(providers[1].links, { topUpUrl: 'https://platform.minimax.io/console/plan' })
  assert.deepEqual(providers[2].links, { topUpUrl: DEEPSEEK })
})

test('a link the host already supplied is never replaced', () => {
  const providers = [
    { id: 'account', kind: 'deepseek-account', status: 'ready', links: { usageUrl: 'https://example.com/usage', topUpUrl: 'https://example.com/top-up' } },
  ]

  applyTopUpLinks(providers, [])

  assert.deepEqual(providers[0].links, { usageUrl: 'https://example.com/usage', topUpUrl: 'https://example.com/top-up' })
})

test('existing links are kept and unsafe ones are dropped', () => {
  const providers = [
    { id: 'p1', kind: 'moonshot', status: 'ready', links: { usageUrl: 'https://platform.kimi.com/console/usage' } },
    { id: 'p2', kind: 'openrouter', status: 'ready', links: { usageUrl: 'javascript:alert(1)' } },
  ]
  const candidates = [{ id: 'p1', baseURL: 'https://api.moonshot.cn/v1' }]

  applyTopUpLinks(providers, candidates)

  assert.deepEqual(providers[0].links, {
    usageUrl: 'https://platform.kimi.com/console/usage',
    topUpUrl: 'https://platform.kimi.com/console/account',
  })
  assert.deepEqual(providers[1].links, { topUpUrl: OPENROUTER })
})

test('cards without a known page stay untouched', () => {
  const providers = [
    { id: 'unknown', kind: 'unknown', status: 'failed', error: { code: 'network' } },
    { id: 'p2', kind: 'minimax-code', status: 'ready' },
  ]

  applyTopUpLinks(providers, [{ id: 'p2', baseURL: 'https://example.com/v1' }])

  assert.equal('links' in providers[0], false)
  assert.equal('links' in providers[1], false)
})

test('malformed input is tolerated', () => {
  assert.deepEqual(applyTopUpLinks(undefined, undefined), undefined)
  assert.deepEqual(applyTopUpLinks(null, []), null)
  assert.deepEqual(applyTopUpLinks([], null), [])

  const providers = [null, 'nope', { id: 'p1', kind: 'openrouter' }]
  applyTopUpLinks(providers, [null, { id: 42 }, { id: 'p1', baseURL: 'https://openrouter.ai/api/v1' }])
  assert.equal(providers[0], null)
  assert.equal(providers[1], 'nope')
  assert.deepEqual(providers[2].links, { topUpUrl: OPENROUTER })
})
