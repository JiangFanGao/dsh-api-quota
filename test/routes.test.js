import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { apply } from '../host/index.js'
import { readStoredCredential, testing } from '../host/login.js'

const HOST = '127.0.0.1:65474'
const ORIGINAL_FETCH = globalThis.fetch

let workDir
let cleanups

function makeReq({ method = 'POST', url = '/dsh-api-quota/login/start', headers = {}, body = '' } = {}) {
  const chunks = body === '' ? [] : [Buffer.from(body)]
  return {
    method,
    url,
    headers: { host: HOST, ...headers },
    async *[Symbol.asyncIterator]() {
      for (const chunk of chunks) yield chunk
    },
  }
}

function makeRes() {
  const state = { status: 0, headers: {}, body: '' }
  return {
    state,
    writeHead(status, headers) {
      state.status = status
      state.headers = headers ?? {}
    },
    end(chunk) {
      state.body = typeof chunk === 'string' ? chunk : ''
    },
    json() {
      return JSON.parse(state.body)
    },
  }
}

function mount(config = {}) {
  let registration = null
  const ctx = {
    webServer: {
      register(options) {
        registration = options
        return () => { registration = null }
      },
    },
    effect(fn) {
      const dispose = fn()
      return dispose
    },
    get() {
      return undefined
    },
  }
  apply(ctx, config)
  cleanups.push(() => registration && registration.handler && null)
  return {
    registration: () => registration,
    call: async (req) => {
      const res = makeRes()
      await registration.handler(req, res)
      return res
    },
  }
}

function stubFetch(answers) {
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    const next = answers.shift()
    if (!next) throw new Error(`unexpected request to ${url}`)
    const status = next.status ?? 200
    return {
      ok: status >= 200 && status < 300,
      status,
      text: async () => JSON.stringify(next.body),
    }
  }
  return calls
}

const DEVICE_CODE = {
  status: 200,
  body: {
    device_code: 'device-secret',
    user_code: 'ABCD-EFGH',
    verification_uri: 'https://account.minimax.cn/oauth-authorize',
    verification_uri_complete: 'https://account.minimax.cn/oauth-authorize?code=ABCD-EFGH',
    expires_in: 300,
    interval: 3,
  },
}

const GRANTED = {
  status: 200,
  body: { access_token: 'access-secret', refresh_token: 'refresh-secret', expires_in: 3600 },
}

beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), 'dsh-api-quota-routes-'))
  process.env.DSH_API_QUOTA_LOGIN_FILE = join(workDir, 'minimax-login.json')
  testing.resetRefreshes()
  cleanups = []
})

afterEach(() => {
  globalThis.fetch = ORIGINAL_FETCH
  delete process.env.DSH_API_QUOTA_LOGIN_FILE
  for (const cleanup of cleanups) cleanup()
})

describe('routing', () => {
  it('registers the plugin prefix on the web server', () => {
    const plugin = mount()
    assert.equal(plugin.registration().kind, 'prefix')
    assert.equal(plugin.registration().path, '/dsh-api-quota')
    assert.equal(typeof plugin.registration().handler, 'function')
  })

  it('answers unknown paths and wrong methods without touching the network', async () => {
    const plugin = mount()
    const unknown = await plugin.call(makeReq({ method: 'GET', url: '/dsh-api-quota/other' }))
    assert.equal(unknown.state.status, 404)
    assert.equal(unknown.json().error, 'not_found')

    const wrongMethod = await plugin.call(makeReq({ method: 'POST', url: '/dsh-api-quota/snapshot' }))
    assert.equal(wrongMethod.state.status, 405)
    assert.equal(wrongMethod.state.headers.allow, 'GET')

    const unknownLogin = await plugin.call(makeReq({
      method: 'POST',
      url: '/dsh-api-quota/login/other',
      headers: { 'x-dsh-api-quota': '1' },
    }))
    assert.equal(unknownLogin.state.status, 404)
  })

  it('marks every answer as non-cacheable JSON', async () => {
    const plugin = mount()
    const res = await plugin.call(makeReq({ method: 'GET', url: '/dsh-api-quota/other' }))
    assert.equal(res.state.headers['content-type'], 'application/json; charset=utf-8')
    assert.equal(res.state.headers['cache-control'], 'no-store')
    assert.equal(res.state.headers['x-content-type-options'], 'nosniff')
  })
})

describe('login route protection', () => {
  it('refuses a request without the plugin header', async () => {
    const plugin = mount()
    const res = await plugin.call(makeReq({ body: '{"region":"cn"}' }))
    assert.equal(res.state.status, 403)
    assert.equal(res.json().error, 'forbidden')
  })

  it('refuses a cross-site request', async () => {
    const plugin = mount()
    const res = await plugin.call(makeReq({
      headers: { 'x-dsh-api-quota': '1', 'sec-fetch-site': 'cross-site' },
      body: '{"region":"cn"}',
    }))
    assert.equal(res.state.status, 403)
  })

  it('refuses a foreign origin', async () => {
    const plugin = mount()
    const res = await plugin.call(makeReq({
      headers: { 'x-dsh-api-quota': '1', origin: 'https://evil.example' },
      body: '{"region":"cn"}',
    }))
    assert.equal(res.state.status, 403)
  })

  it('accepts the page\'s own origin', async () => {
    const plugin = mount()
    stubFetch([DEVICE_CODE])
    const res = await plugin.call(makeReq({
      headers: { 'x-dsh-api-quota': '1', origin: `http://${HOST}`, 'sec-fetch-site': 'same-origin' },
      body: '{"region":"cn"}',
    }))
    assert.equal(res.state.status, 200)
  })

  it('refuses anything but POST', async () => {
    const plugin = mount()
    const res = await plugin.call(makeReq({
      method: 'GET',
      url: '/dsh-api-quota/login/poll',
      headers: { 'x-dsh-api-quota': '1' },
    }))
    assert.equal(res.state.status, 405)
    assert.equal(res.state.headers.allow, 'POST')
  })
})

describe('login start', () => {
  it('returns only the public part of the device session', async () => {
    const plugin = mount()
    stubFetch([DEVICE_CODE])
    const res = await plugin.call(makeReq({ headers: { 'x-dsh-api-quota': '1' }, body: '{"region":"cn"}' }))

    assert.equal(res.state.status, 200)
    const payload = res.json()
    assert.equal(payload.ok, true)
    assert.equal(payload.session.userCode, 'ABCD-EFGH')
    assert.equal(payload.session.verificationUriComplete, DEVICE_CODE.body.verification_uri_complete)
    assert.equal(res.state.body.includes('device-secret'), false)
    assert.equal(res.state.body.includes('codeVerifier'), false)
  })

  it('rejects an unknown region before calling MiniMax', async () => {
    const plugin = mount()
    const calls = stubFetch([])
    const res = await plugin.call(makeReq({ headers: { 'x-dsh-api-quota': '1' }, body: '{"region":"evil"}' }))
    assert.equal(res.state.status, 400)
    assert.equal(res.json().error, 'unsupported_region')
    assert.equal(calls.length, 0)
  })

  it('rejects a malformed or oversized body', async () => {
    const plugin = mount()
    stubFetch([])

    const malformed = await plugin.call(makeReq({ headers: { 'x-dsh-api-quota': '1' }, body: 'not json' }))
    assert.equal(malformed.state.status, 400)
    assert.equal(malformed.json().error, 'bad_request')

    const oversized = await plugin.call(makeReq({
      headers: { 'x-dsh-api-quota': '1' },
      body: JSON.stringify({ region: 'cn', padding: 'x'.repeat(5000) }),
    }))
    assert.equal(oversized.state.status, 400)
    assert.equal(oversized.json().error, 'bad_request')
  })

  it('turns an upstream failure into a code, never into its body', async () => {
    const plugin = mount()
    stubFetch([{ status: 400, body: { error: 'invalid_client', secret: 'do-not-leak' } }])
    const res = await plugin.call(makeReq({ headers: { 'x-dsh-api-quota': '1' }, body: '{"region":"cn"}' }))

    assert.equal(res.state.status, 502)
    assert.equal(res.json().error, 'device_code_failed')
    assert.equal(res.state.body.includes('do-not-leak'), false)
  })
})

describe('login poll, cancel and sign-out', () => {
  const start = async (plugin) => plugin.call(makeReq({
    headers: { 'x-dsh-api-quota': '1' },
    body: '{"region":"cn"}',
  }))

  it('keeps the token on the host and reports only the state', async () => {
    const plugin = mount()
    stubFetch([DEVICE_CODE, GRANTED])
    await start(plugin)

    const res = await plugin.call(makeReq({ url: '/dsh-api-quota/login/poll', headers: { 'x-dsh-api-quota': '1' } }))
    assert.equal(res.state.status, 200)
    assert.deepEqual(res.json(), { ok: true, state: 'signed-in' })
    assert.equal(res.state.body.includes('access-secret'), false)
    assert.equal(res.state.body.includes('refresh-secret'), false)

    const stored = await readStoredCredential('cn')
    assert.equal(stored.accessToken, 'access-secret')
  })

  it('reports a pending approval and keeps the session alive', async () => {
    const plugin = mount()
    stubFetch([DEVICE_CODE, { status: 400, body: { error: 'authorization_pending' } }])
    await start(plugin)

    const res = await plugin.call(makeReq({ url: '/dsh-api-quota/login/poll', headers: { 'x-dsh-api-quota': '1' } }))
    assert.equal(res.json().state, 'pending')

    const after = await plugin.call(makeReq({ url: '/dsh-api-quota/login/cancel', headers: { 'x-dsh-api-quota': '1' } }))
    assert.deepEqual(after.json(), { ok: true, cancelled: true })
  })

  it('cancels a session that was never started', async () => {
    const plugin = mount()
    stubFetch([])
    const res = await plugin.call(makeReq({ url: '/dsh-api-quota/login/cancel', headers: { 'x-dsh-api-quota': '1' } }))
    assert.deepEqual(res.json(), { ok: true, cancelled: false })
  })

  it('removes only this plugin\'s own credential on sign-out', async () => {
    const plugin = mount()
    stubFetch([DEVICE_CODE, GRANTED])
    await start(plugin)
    await plugin.call(makeReq({ url: '/dsh-api-quota/login/poll', headers: { 'x-dsh-api-quota': '1' } }))
    assert.equal((await readStoredCredential('cn')).accessToken, 'access-secret')

    const res = await plugin.call(makeReq({
      url: '/dsh-api-quota/login/signout',
      headers: { 'x-dsh-api-quota': '1' },
      body: '{"region":"cn"}',
    }))
    assert.deepEqual(res.json(), { ok: true, removed: true })
    assert.equal(await readStoredCredential('cn'), undefined)

    const again = await plugin.call(makeReq({
      url: '/dsh-api-quota/login/signout',
      headers: { 'x-dsh-api-quota': '1' },
      body: '{"region":"cn"}',
    }))
    assert.deepEqual(again.json(), { ok: true, removed: false })
  })

  it('rejects a sign-out for an unknown region', async () => {
    const plugin = mount()
    stubFetch([])
    const res = await plugin.call(makeReq({
      url: '/dsh-api-quota/login/signout',
      headers: { 'x-dsh-api-quota': '1' },
      body: '{"region":"evil"}',
    }))
    assert.equal(res.state.status, 400)
    assert.equal(res.json().error, 'unsupported_region')
  })
})
