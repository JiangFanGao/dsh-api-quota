import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, beforeEach, describe, it } from 'node:test'

import {
  createPendingLogin,
  deleteStoredCredential,
  isSupportedRegion,
  loginStorePath,
  makePkce,
  parseLoginStore,
  pollDeviceLogin,
  publicSession,
  readStoredCredential,
  refreshCredential,
  resolvePluginToken,
  startDeviceLogin,
  testing,
  writeStoredCredential,
} from '../host/login.js'

const NOW = 1_700_000_000_000

function jsonResponse(status, document) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(document),
  }
}

function recordingFetch(answers) {
  const calls = []
  const fetchImpl = async (url, init) => {
    calls.push({ url, init, form: Object.fromEntries(new URLSearchParams(init.body)) })
    const next = answers.shift()
    if (!next) throw new Error(`unexpected request to ${url}`)
    return next
  }
  return { fetchImpl, calls }
}

let workDir
beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), 'dsh-api-quota-login-'))
  process.env.DSH_API_QUOTA_LOGIN_FILE = join(workDir, 'minimax-login.json')
  testing.resetRefreshes()
})

after(async () => {
  delete process.env.DSH_API_QUOTA_LOGIN_FILE
})

describe('PKCE', () => {
  it('derives the S256 challenge from the verifier', () => {
    const { verifier, challenge } = makePkce()
    assert.match(verifier, /^[A-Za-z0-9_-]{43}$/)
    assert.equal(challenge, createHash('sha256').update(verifier).digest('base64url'))
  })

  it('never repeats a verifier', () => {
    const seen = new Set()
    for (let index = 0; index < 50; index += 1) seen.add(makePkce(randomBytes).verifier)
    assert.equal(seen.size, 50)
  })
})

describe('device code request', () => {
  it('posts the public client, scope, audience and PKCE challenge', async () => {
    const { fetchImpl, calls } = recordingFetch([jsonResponse(200, {
      device_code: 'device-1',
      user_code: 'ABCD-EFGH',
      verification_uri: 'https://account.minimax.cn/oauth-authorize',
      verification_uri_complete: 'https://account.minimax.cn/oauth-authorize?code=ABCD-EFGH',
      expires_in: 300,
      interval: 3,
    })])

    const session = await startDeviceLogin('cn', { fetchImpl, now: NOW })

    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, 'https://account.minimax.cn/oauth2/device/code')
    assert.equal(calls[0].init.method, 'POST')
    assert.equal(calls[0].init.redirect, 'error')
    assert.equal(calls[0].form.client_id, 'mcode-public')
    assert.equal(calls[0].form.scope, 'agent.default')
    assert.equal(calls[0].form.audience, 'agent-backend')
    assert.equal(calls[0].form.code_challenge_method, 'S256')
    assert.equal(calls[0].form.code_challenge, createHash('sha256').update(session.codeVerifier).digest('base64url'))
    assert.equal(session.expiresAtMs, NOW + 300_000)
    assert.equal(session.intervalSec, 3)
  })

  it('keeps the device code and verifier out of the browser-facing session', async () => {
    const { fetchImpl } = recordingFetch([jsonResponse(200, {
      device_code: 'device-1', user_code: 'ABCD-EFGH', verification_uri: 'https://account.minimax.cn/oauth-authorize',
    })])
    const session = await startDeviceLogin('cn', { fetchImpl, now: NOW })
    const shared = publicSession(session)

    assert.deepEqual(Object.keys(shared).sort(), ['expiresAtMs', 'intervalSec', 'region', 'userCode', 'verificationUri', 'verificationUriComplete'])
    assert.equal(JSON.stringify(shared).includes('device-1'), false)
    assert.equal(JSON.stringify(shared).includes(session.codeVerifier), false)
  })

  it('rejects an unsupported region before any request', async () => {
    const { fetchImpl, calls } = recordingFetch([])
    await assert.rejects(() => startDeviceLogin('evil', { fetchImpl, now: NOW }), /unsupported_region/)
    assert.equal(calls.length, 0)
    assert.equal(isSupportedRegion('evil'), false)
  })

  it('reports an upstream failure without leaking its body', async () => {
    const { fetchImpl } = recordingFetch([jsonResponse(400, { error: 'invalid_client', secret: 'do-not-leak' })])
    await assert.rejects(() => startDeviceLogin('cn', { fetchImpl, now: NOW }), error => {
      assert.equal(error.code, 'device_code_failed')
      assert.equal(String(error.message).includes('do-not-leak'), false)
      return true
    })
  })
})

describe('device code polling', () => {
  const session = {
    region: 'cn',
    deviceCode: 'device-1',
    codeVerifier: 'verifier-1',
    expiresAtMs: NOW + 300_000,
  }

  it('treats authorization_pending as a normal answer', async () => {
    const { fetchImpl, calls } = recordingFetch([jsonResponse(400, {
      error: 'authorization_pending', error_description: 'the user has not finished authorizing yet',
    })])
    const result = await pollDeviceLogin(session, { fetchImpl, now: NOW })
    assert.deepEqual(result, { state: 'pending' })
    assert.equal(calls[0].url, 'https://account.minimax.cn/oauth2/token')
    assert.equal(calls[0].form.grant_type, 'urn:ietf:params:oauth:grant-type:device_code')
    assert.equal(calls[0].form.device_code, 'device-1')
    assert.equal(calls[0].form.code_verifier, 'verifier-1')
  })

  it('maps slow_down, expired_token and access_denied', async () => {
    const answers = [
      jsonResponse(400, { error: 'slow_down' }),
      jsonResponse(400, { error: 'expired_token', error_description: 'too late' }),
      jsonResponse(400, { error: 'access_denied' }),
    ]
    assert.deepEqual(await pollDeviceLogin(session, { fetchImpl: recordingFetch([answers[0]]).fetchImpl, now: NOW }), { state: 'slow-down' })
    assert.deepEqual(await pollDeviceLogin(session, { fetchImpl: recordingFetch([answers[1]]).fetchImpl, now: NOW }), { state: 'expired', message: 'too late' })
    assert.deepEqual(await pollDeviceLogin(session, { fetchImpl: recordingFetch([answers[2]]).fetchImpl, now: NOW }), { state: 'denied', message: undefined })
  })

  it('turns a granted token into a credential with an expiry', async () => {
    const { fetchImpl } = recordingFetch([jsonResponse(200, {
      access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 3600,
    })])
    const result = await pollDeviceLogin(session, { fetchImpl, now: NOW })

    assert.equal(result.state, 'signed-in')
    assert.deepEqual(result.credential, {
      schemaVersion: 1,
      clientId: 'mcode-public',
      scopes: ['agent.default'],
      audience: 'agent-backend',
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
      expiresAtMs: NOW + 3_600_000,
      obtainedAtMs: NOW,
    })
  })

  it('never polls a session that already expired locally', async () => {
    const { fetchImpl, calls } = recordingFetch([])
    const result = await pollDeviceLogin({ ...session, expiresAtMs: NOW - 1 }, { fetchImpl, now: NOW })
    assert.equal(result.state, 'expired')
    assert.equal(calls.length, 0)
  })

  it('refuses a 200 answer without an access token', async () => {
    const { fetchImpl } = recordingFetch([jsonResponse(200, { token_type: 'Bearer' })])
    const result = await pollDeviceLogin(session, { fetchImpl, now: NOW })
    assert.equal(result.state, 'error')
  })
})

describe('refresh', () => {
  const credential = {
    schemaVersion: 1,
    clientId: 'mcode-public',
    scopes: ['agent.default'],
    audience: 'agent-backend',
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
    expiresAtMs: NOW,
    obtainedAtMs: NOW - 1000,
  }

  it('stores the rotated refresh token', async () => {
    const { fetchImpl, calls } = recordingFetch([jsonResponse(200, {
      access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 3600,
    })])
    const fresh = await refreshCredential(credential, 'cn', { fetchImpl, now: NOW })

    assert.equal(calls[0].form.grant_type, 'refresh_token')
    assert.equal(calls[0].form.refresh_token, 'refresh-1')
    assert.equal(fresh.accessToken, 'access-2')
    assert.equal(fresh.refreshToken, 'refresh-2')
    assert.equal(fresh.expiresAtMs, NOW + 3_600_000)
  })

  it('keeps the old refresh token when the server does not rotate it', async () => {
    const { fetchImpl } = recordingFetch([jsonResponse(200, { access_token: 'access-2' })])
    const fresh = await refreshCredential(credential, 'cn', { fetchImpl, now: NOW })
    assert.equal(fresh.refreshToken, 'refresh-1')
  })

  it('asks for a new sign-in when the server rejects the refresh token', async () => {
    const { fetchImpl } = recordingFetch([jsonResponse(400, { error: 'invalid_grant' })])
    await assert.rejects(() => refreshCredential(credential, 'cn', { fetchImpl, now: NOW }), /reauth_required/)
  })

  it('never calls the server without a refresh token', async () => {
    const { fetchImpl, calls } = recordingFetch([])
    await assert.rejects(() => refreshCredential({ accessToken: 'a' }, 'cn', { fetchImpl, now: NOW }), /reauth_required/)
    assert.equal(calls.length, 0)
  })
})

describe('credential store', () => {
  it('keeps only well-formed credentials of supported regions', () => {
    const store = parseLoginStore(JSON.stringify({
      version: 1,
      regions: {
        cn: { accessToken: 'access-1', refreshToken: 'refresh-1', expiresAtMs: 1, obtainedAtMs: 2, scopes: ['agent.default', 7] },
        io: { accessToken: '' },
        evil: { accessToken: 'access-2' },
        com: 'not-an-object',
      },
    }))

    assert.deepEqual(Object.keys(store.regions), ['cn'])
    assert.deepEqual(store.regions.cn, {
      schemaVersion: 1,
      clientId: 'mcode-public',
      scopes: ['agent.default'],
      audience: 'agent-backend',
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
      expiresAtMs: 1,
      obtainedAtMs: 2,
    })
  })

  it('survives a corrupt file', () => {
    assert.deepEqual(parseLoginStore('{ not json'), { version: 1, regions: {} })
    assert.deepEqual(parseLoginStore('null'), { version: 1, regions: {} })
  })

  it('round-trips a credential in this plugin\'s own file', async () => {
    assert.equal(await readStoredCredential('cn'), undefined)
    await writeStoredCredential('cn', { accessToken: 'access-1', refreshToken: 'refresh-1' })
    const stored = await readStoredCredential('cn')
    assert.equal(stored.accessToken, 'access-1')

    const onDisk = JSON.parse(await readFile(loginStorePath(), 'utf8'))
    assert.deepEqual(Object.keys(onDisk.regions), ['cn'])
    assert.equal(JSON.stringify(onDisk).includes('desktop'), false)
  })

  it('removes only the requested region', async () => {
    await writeStoredCredential('cn', { accessToken: 'access-1' })
    await writeStoredCredential('io', { accessToken: 'access-2' })

    assert.equal(await deleteStoredCredential('cn'), true)
    assert.equal(await readStoredCredential('cn'), undefined)
    assert.equal((await readStoredCredential('io')).accessToken, 'access-2')
    assert.equal(await deleteStoredCredential('cn'), false)
  })

  it('refuses to store an unusable credential', async () => {
    await assert.rejects(() => writeStoredCredential('cn', { refreshToken: 'refresh-1' }), /invalid_response/)
    await assert.rejects(() => writeStoredCredential('evil', { accessToken: 'a' }), /unsupported_region/)
  })
})

describe('token resolution', () => {
  it('reports signed_out when this plugin holds nothing', async () => {
    assert.deepEqual(await resolvePluginToken('cn'), { state: 'signed_out' })
  })

  it('uses a token that is not near expiry without any request', async () => {
    await writeStoredCredential('cn', { accessToken: 'access-1', refreshToken: 'refresh-1', expiresAtMs: NOW + 3_600_000 })
    const { fetchImpl, calls } = recordingFetch([])
    const result = await resolvePluginToken('cn', { fetchImpl, now: NOW })
    assert.deepEqual(result, { state: 'ok', token: 'access-1' })
    assert.equal(calls.length, 0)
  })

  it('refreshes once for concurrent callers and persists the rotation', async () => {
    await writeStoredCredential('cn', { accessToken: 'access-1', refreshToken: 'refresh-1', expiresAtMs: NOW + 1_000 })
    const { fetchImpl, calls } = recordingFetch([jsonResponse(200, {
      access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 3600,
    })])

    const [first, second] = await Promise.all([
      resolvePluginToken('cn', { fetchImpl, now: NOW }),
      resolvePluginToken('cn', { fetchImpl, now: NOW }),
    ])

    assert.equal(calls.length, 1)
    assert.deepEqual(first, { state: 'ok', token: 'access-2' })
    assert.deepEqual(second, { state: 'ok', token: 'access-2' })

    const stored = await readStoredCredential('cn')
    assert.equal(stored.accessToken, 'access-2')
    assert.equal(stored.refreshToken, 'refresh-2')
  })

  it('asks for a new sign-in when the stored credential can no longer be renewed', async () => {
    await writeStoredCredential('cn', { accessToken: 'access-1', refreshToken: 'refresh-1', expiresAtMs: NOW })
    const { fetchImpl } = recordingFetch([jsonResponse(400, { error: 'invalid_grant' })])
    assert.deepEqual(await resolvePluginToken('cn', { fetchImpl, now: NOW }), { state: 'reauth_required' })
  })
})

describe('pending login', () => {
  it('stores the credential once the person approves, then forgets the session', async () => {
    const pending = createPendingLogin()
    const { fetchImpl } = recordingFetch([
      jsonResponse(200, { device_code: 'device-1', user_code: 'ABCD-EFGH', verification_uri: 'https://account.minimax.cn/oauth-authorize' }),
      jsonResponse(200, { access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 3600 }),
    ])

    const session = await pending.start('cn', { fetchImpl, now: NOW })
    assert.equal(session.userCode, 'ABCD-EFGH')

    const result = await pending.poll({ fetchImpl, now: NOW })
    assert.deepEqual(result, { state: 'signed-in', region: 'cn' })
    assert.equal(pending.peek(), null)
    assert.equal((await readStoredCredential('cn')).accessToken, 'access-1')

    const afterwards = await pending.poll({ fetchImpl, now: NOW })
    assert.equal(afterwards.state, 'expired')
  })

  it('keeps waiting while the person has not answered yet', async () => {
    const pending = createPendingLogin()
    const { fetchImpl } = recordingFetch([
      jsonResponse(200, { device_code: 'device-1', user_code: 'ABCD-EFGH' }),
      jsonResponse(400, { error: 'authorization_pending' }),
    ])
    await pending.start('cn', { fetchImpl, now: NOW })
    const result = await pending.poll({ fetchImpl, now: NOW })
    assert.equal(result.state, 'pending')
    assert.equal(pending.peek().userCode, 'ABCD-EFGH')
  })

  it('drops a denied session', async () => {
    const pending = createPendingLogin()
    const { fetchImpl } = recordingFetch([
      jsonResponse(200, { device_code: 'device-1', user_code: 'ABCD-EFGH' }),
      jsonResponse(400, { error: 'access_denied' }),
    ])
    await pending.start('cn', { fetchImpl, now: NOW })
    assert.equal((await pending.poll({ fetchImpl, now: NOW })).state, 'denied')
    assert.equal(pending.peek(), null)
    assert.equal(await readStoredCredential('cn'), undefined)
  })

  it('can be cancelled', async () => {
    const pending = createPendingLogin()
    const { fetchImpl } = recordingFetch([
      jsonResponse(200, { device_code: 'device-1', user_code: 'ABCD-EFGH' }),
    ])
    await pending.start('cn', { fetchImpl, now: NOW })
    assert.equal(pending.cancel(), true)
    assert.equal(pending.cancel(), false)
    assert.equal(pending.peek(), null)
  })
})

describe('isolation from the desktop app', () => {
  it('never reads or writes the desktop auth files', async () => {
    const workDirFiles = join(workDir, 'auth.json')
    await writeFile(workDirFiles, '{"records":{}}', 'utf8')

    const { fetchImpl } = recordingFetch([
      jsonResponse(200, { device_code: 'device-1', user_code: 'ABCD-EFGH' }),
      jsonResponse(200, { access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 3600 }),
    ])
    const pending = createPendingLogin()
    await pending.start('cn', { fetchImpl, now: NOW })
    await pending.poll({ fetchImpl, now: NOW })

    assert.equal(await readFile(workDirFiles, 'utf8'), '{"records":{}}')
    assert.equal(loginStorePath().startsWith(workDir), true)
    await rm(workDir, { recursive: true, force: true })
  })
})
