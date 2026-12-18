/**
 * The plugin's own MiniMax sign-in.
 *
 * The desktop app owns its credential files and the lock around them, so this
 * plugin never renews the desktop token: a pair written from outside the app's
 * own lock leaves its two auth files disagreeing and costs the user their
 * sign-in. Instead, when the desktop credential is missing, expired or being
 * replaced, quota reads fall back to a credential this plugin obtained itself
 * through MiniMax's own OAuth 2.0 device authorization grant (RFC 8628):
 *
 * 1. `POST /oauth2/device/code` asks for a device code. The answer carries a
 *    short user code and the page where the person approves it.
 * 2. The person opens that page in their own browser and approves the request.
 * 3. `POST /oauth2/token` is polled with the device code until the grant
 *    arrives.
 *
 * The plugin never sees a password or a verification code. PKCE is used, so a
 * leaked device code cannot be redeemed without the verifier, which never
 * leaves this process. The token is kept in this plugin's own file under the
 * Harness home and is refreshed there, serialized per region so a rotating
 * refresh token is never sent twice. Nothing here reads or writes the desktop
 * app's auth files, and no token is ever logged, returned to the browser, or
 * included in a snapshot.
 */

import { createHash, randomBytes } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

/** The client id the desktop app's own sign-in uses. */
const MINIMAX_OAUTH_CLIENT_ID = 'mcode-public'
/** The scope the app requests. */
const MINIMAX_OAUTH_SCOPES = ['agent.default']
/** The audience the app's tokens are issued for. */
const MINIMAX_OAUTH_AUDIENCE = 'agent-backend'
/** Authorization server per region. */
export const MINIMAX_AUTH_HOSTS = Object.freeze({
  cn: 'https://account.minimax.cn',
  io: 'https://account.minimax.io',
  com: 'https://account.minimaxi.com',
})
const DEVICE_CODE_PATH = '/oauth2/device/code'
const TOKEN_PATH = '/oauth2/token'
const DEVICE_CODE_GRANT = 'urn:ietf:params:oauth:grant-type:device_code'

const LOGIN_STORE_VERSION = 1
/** Refresh a little before the access token actually expires. */
const REFRESH_SKEW_MS = 60_000
const DEFAULT_TIMEOUT_MS = 15_000
const DEFAULT_EXPIRES_IN_SEC = 300
const DEFAULT_INTERVAL_SEC = 3

export class LoginError extends Error {
  constructor(code) {
    super(code)
    this.name = 'QuotaLoginError'
    this.code = code
  }
}

export function isSupportedRegion(region) {
  return typeof region === 'string' && Object.hasOwn(MINIMAX_AUTH_HOSTS, region)
}

function authHost(region) {
  if (!isSupportedRegion(region)) throw new LoginError('unsupported_region')
  return MINIMAX_AUTH_HOSTS[region]
}

/** A PKCE verifier and its S256 challenge; the verifier never leaves this process. */
export function makePkce(random = randomBytes, hash = createHash) {
  const verifier = random(32).toString('base64url')
  return {
    verifier,
    challenge: hash('sha256').update(verifier).digest('base64url'),
  }
}

/** POST a form and read the answer without ever throwing on a non-2xx status. */
async function postForm(url, params, { fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let response
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(params),
      redirect: 'error',
      signal: controller.signal,
    })
  } catch (error) {
    throw new LoginError(controller.signal.aborted ? 'timeout' : 'network')
  } finally {
    clearTimeout(timer)
  }

  const text = await response.text()
  let document
  try {
    document = JSON.parse(text)
  } catch {
    document = undefined
  }
  return { ok: response.ok, status: response.status, document }
}

function readTokenDocument(document) {
  if (!document || typeof document !== 'object') return undefined
  const accessToken = document.access_token
  if (typeof accessToken !== 'string' || accessToken.length === 0) return undefined
  return {
    accessToken,
    refreshToken: typeof document.refresh_token === 'string' && document.refresh_token.length > 0
      ? document.refresh_token
      : undefined,
    expiresInSec: typeof document.expires_in === 'number' && Number.isFinite(document.expires_in)
      ? document.expires_in
      : undefined,
  }
}

function errorField(document, key) {
  if (!document || typeof document !== 'object') return undefined
  const value = document[key]
  return typeof value === 'string' && value.length > 0 ? value.slice(0, 200) : undefined
}

/**
 * Ask the authorization server for a device code.
 *
 * @returns the pending session. `deviceCode` and `codeVerifier` stay on the host;
 *   `publicSession` is what the browser may see.
 */
export async function startDeviceLogin(region, { fetchImpl = fetch, now = Date.now(), timeoutMs } = {}) {
  const host = authHost(region)
  const { verifier, challenge } = makePkce()
  const { ok, document } = await postForm(`${host}${DEVICE_CODE_PATH}`, {
    client_id: MINIMAX_OAUTH_CLIENT_ID,
    scope: MINIMAX_OAUTH_SCOPES.join(' '),
    audience: MINIMAX_OAUTH_AUDIENCE,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }, { fetchImpl, timeoutMs })
  if (!ok) throw new LoginError('device_code_failed')

  const deviceCode = document?.device_code
  if (typeof deviceCode !== 'string' || deviceCode.length === 0) throw new LoginError('invalid_response')
  const expiresInSec = typeof document.expires_in === 'number' && Number.isFinite(document.expires_in)
    ? document.expires_in
    : DEFAULT_EXPIRES_IN_SEC
  const intervalSec = typeof document.interval === 'number' && Number.isFinite(document.interval)
    ? document.interval
    : DEFAULT_INTERVAL_SEC

  return {
    region,
    deviceCode,
    codeVerifier: verifier,
    userCode: typeof document.user_code === 'string' ? document.user_code : '',
    verificationUri: typeof document.verification_uri === 'string' ? document.verification_uri : '',
    verificationUriComplete: typeof document.verification_uri_complete === 'string'
      ? document.verification_uri_complete
      : '',
    expiresAtMs: now + expiresInSec * 1000,
    intervalSec,
  }
}

/** The part of a pending session the browser is allowed to see. */
export function publicSession(session) {
  if (!session) return null
  return {
    region: session.region,
    userCode: session.userCode,
    verificationUri: session.verificationUri,
    verificationUriComplete: session.verificationUriComplete,
    expiresAtMs: session.expiresAtMs,
    intervalSec: session.intervalSec,
  }
}

/**
 * Poll for the grant. `authorization_pending` is a normal answer, not an error.
 *
 * @returns `{ state: 'signed-in', credential }`, `{ state: 'pending' }`,
 *   `{ state: 'slow-down' }`, or `{ state: 'expired' | 'denied' | 'error', message }`.
 */
export async function pollDeviceLogin(session, { fetchImpl = fetch, now = Date.now(), timeoutMs } = {}) {
  if (!session || typeof session.deviceCode !== 'string') return { state: 'expired', message: undefined }
  if (Number.isFinite(session.expiresAtMs) && session.expiresAtMs <= now) return { state: 'expired', message: undefined }

  const host = authHost(session.region)
  const { ok, status, document } = await postForm(`${host}${TOKEN_PATH}`, {
    client_id: MINIMAX_OAUTH_CLIENT_ID,
    grant_type: DEVICE_CODE_GRANT,
    device_code: session.deviceCode,
    code_verifier: session.codeVerifier,
  }, { fetchImpl, timeoutMs })

  if (ok) {
    const token = readTokenDocument(document)
    if (!token) return { state: 'error', message: undefined }
    return {
      state: 'signed-in',
      credential: {
        schemaVersion: 1,
        clientId: MINIMAX_OAUTH_CLIENT_ID,
        scopes: [...MINIMAX_OAUTH_SCOPES],
        audience: MINIMAX_OAUTH_AUDIENCE,
        accessToken: token.accessToken,
        ...(token.refreshToken ? { refreshToken: token.refreshToken } : {}),
        ...(token.expiresInSec === undefined ? {} : { expiresAtMs: now + token.expiresInSec * 1000 }),
        obtainedAtMs: now,
      },
    }
  }

  const error = errorField(document, 'error')
  const message = errorField(document, 'error_description')
  if (error === 'authorization_pending') return { state: 'pending' }
  if (error === 'slow_down') return { state: 'slow-down' }
  if (error === 'expired_token') return { state: 'expired', message }
  if (error === 'access_denied') return { state: 'denied', message }
  return { state: 'error', message: message ?? `HTTP ${status}` }
}

/**
 * Exchange the stored refresh token for a fresh access token. The authorization
 * server rotates the refresh token, so the answer replaces the stored pair.
 */
export async function refreshCredential(credential, region, { fetchImpl = fetch, now = Date.now(), timeoutMs } = {}) {
  const host = authHost(region)
  if (!credential || typeof credential.refreshToken !== 'string' || credential.refreshToken.length === 0) {
    throw new LoginError('reauth_required')
  }
  const { ok, document } = await postForm(`${host}${TOKEN_PATH}`, {
    grant_type: 'refresh_token',
    refresh_token: credential.refreshToken,
    client_id: typeof credential.clientId === 'string' ? credential.clientId : MINIMAX_OAUTH_CLIENT_ID,
    scope: Array.isArray(credential.scopes) && credential.scopes.length > 0
      ? credential.scopes.join(' ')
      : MINIMAX_OAUTH_SCOPES.join(' '),
    audience: typeof credential.audience === 'string' ? credential.audience : MINIMAX_OAUTH_AUDIENCE,
  }, { fetchImpl, timeoutMs })
  if (!ok) throw new LoginError('reauth_required')

  const token = readTokenDocument(document)
  if (!token) throw new LoginError('invalid_response')
  return {
    ...credential,
    accessToken: token.accessToken,
    refreshToken: token.refreshToken ?? credential.refreshToken,
    ...(token.expiresInSec === undefined ? {} : { expiresAtMs: now + token.expiresInSec * 1000 }),
    obtainedAtMs: now,
  }
}

// ---------------------------------------------------------------------------
// Storage: this plugin's own file, never the desktop app's
// ---------------------------------------------------------------------------

export function loginStorePath() {
  const override = process.env.DSH_API_QUOTA_LOGIN_FILE
  if (typeof override === 'string' && override.trim()) return override.trim()
  return join(homedir(), '.dsh', 'storages', 'dsh-api-quota', 'minimax-login.json')
}

function validCredential(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  if (typeof value.accessToken !== 'string' || value.accessToken.length === 0) return undefined
  const credential = {
    schemaVersion: 1,
    clientId: typeof value.clientId === 'string' ? value.clientId : MINIMAX_OAUTH_CLIENT_ID,
    scopes: Array.isArray(value.scopes) ? value.scopes.filter(scope => typeof scope === 'string') : [...MINIMAX_OAUTH_SCOPES],
    audience: typeof value.audience === 'string' ? value.audience : MINIMAX_OAUTH_AUDIENCE,
    accessToken: value.accessToken,
  }
  if (typeof value.refreshToken === 'string' && value.refreshToken.length > 0) credential.refreshToken = value.refreshToken
  if (typeof value.expiresAtMs === 'number' && Number.isFinite(value.expiresAtMs)) credential.expiresAtMs = value.expiresAtMs
  if (typeof value.obtainedAtMs === 'number' && Number.isFinite(value.obtainedAtMs)) credential.obtainedAtMs = value.obtainedAtMs
  return credential
}

export function parseLoginStore(text) {
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    return { version: LOGIN_STORE_VERSION, regions: {} }
  }
  const regions = {}
  const source = parsed?.regions
  if (source && typeof source === 'object' && !Array.isArray(source)) {
    for (const [region, value] of Object.entries(source)) {
      if (!isSupportedRegion(region)) continue
      const credential = validCredential(value)
      if (credential) regions[region] = credential
    }
  }
  return { version: LOGIN_STORE_VERSION, regions }
}

async function readStore() {
  let text
  try {
    text = await readFile(loginStorePath(), 'utf8')
  } catch {
    return { version: LOGIN_STORE_VERSION, regions: {} }
  }
  return parseLoginStore(text)
}

async function writeStore(store) {
  const path = loginStorePath()
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, JSON.stringify({ version: LOGIN_STORE_VERSION, regions: store.regions }, null, 2) + '\n', {
    encoding: 'utf8',
    mode: 0o600,
  })
}

export async function readStoredCredential(region) {
  if (!isSupportedRegion(region)) return undefined
  const store = await readStore()
  return store.regions[region]
}

export async function writeStoredCredential(region, credential) {
  if (!isSupportedRegion(region)) throw new LoginError('unsupported_region')
  const valid = validCredential(credential)
  if (!valid) throw new LoginError('invalid_response')
  const store = await readStore()
  store.regions[region] = valid
  await writeStore(store)
  return valid
}

/** Remove only this plugin's own credential for a region. */
export async function deleteStoredCredential(region) {
  if (!isSupportedRegion(region)) throw new LoginError('unsupported_region')
  const store = await readStore()
  if (!Object.hasOwn(store.regions, region)) return false
  delete store.regions[region]
  if (Object.keys(store.regions).length === 0) {
    await rm(loginStorePath(), { force: true })
    return true
  }
  await writeStore(store)
  return true
}

// ---------------------------------------------------------------------------
// Resolution used by the quota collector
// ---------------------------------------------------------------------------

// A rotating refresh token may only be exchanged once. The MiniMax provider
// plugin (dsh-cn-providers) renews the same stored login, so the in-flight map
// is shared process-wide to make both plugins join the same refresh request.
const REFRESH_MAP_KEY = Symbol.for('dsh.minimax.oauth.refresh')
const refreshes = (globalThis[REFRESH_MAP_KEY] ??= new Map())

/**
 * The plugin's own bearer for a region, refreshing and persisting it when the
 * access token is about to expire. Concurrent callers share one refresh request,
 * so a rotating refresh token is never sent twice.
 *
 * @returns `{ state: 'ok', token }`, `{ state: 'signed_out' }` when this plugin
 *   holds no credential, or `{ state: 'reauth_required' }` when the stored
 *   credential can no longer be renewed.
 */
export async function resolvePluginToken(region, deps = {}) {
  if (!isSupportedRegion(region)) return { state: 'signed_out' }
  const now = deps.now ?? Date.now()

  let credential
  try {
    credential = await readStoredCredential(region)
  } catch {
    return { state: 'signed_out' }
  }
  if (!credential) return { state: 'signed_out' }

  const expiresAtMs = credential.expiresAtMs
  if (expiresAtMs === undefined || expiresAtMs - REFRESH_SKEW_MS > now) {
    return { state: 'ok', token: credential.accessToken }
  }

  let pending = refreshes.get(region)
  if (!pending) {
    pending = (async () => {
      const fresh = await refreshCredential(credential, region, deps)
      await writeStoredCredential(region, fresh)
      return fresh
    })()
    refreshes.set(region, pending)
    const clear = () => {
      if (refreshes.get(region) === pending) refreshes.delete(region)
    }
    pending.then(clear, clear)
  }

  try {
    const fresh = await pending
    return { state: 'ok', token: fresh.accessToken }
  } catch {
    return { state: 'reauth_required' }
  }
}

// ---------------------------------------------------------------------------
// One pending device login at a time, kept in memory only
// ---------------------------------------------------------------------------

export function createPendingLogin() {
  let session
  return {
    async start(region, deps = {}) {
      session = await startDeviceLogin(region, deps)
      return publicSession(session)
    },
    /** @returns the poll outcome; a finished session is dropped. */
    async poll(deps = {}) {
      if (!session) return { state: 'expired', message: undefined }
      const result = await pollDeviceLogin(session, deps)
      if (result.state === 'signed-in') {
        const region = session.region
        session = undefined
        try {
          await writeStoredCredential(region, result.credential)
        } catch (error) {
          return { state: 'error', message: error instanceof LoginError ? error.code : 'store_failed' }
        }
        return { state: 'signed-in', region }
      }
      if (result.state !== 'pending' && result.state !== 'slow-down') session = undefined
      return { state: result.state, message: result.message }
    },
    cancel() {
      const had = Boolean(session)
      session = undefined
      return had
    },
    peek() {
      return publicSession(session)
    },
  }
}

export const testing = {
  makePkce,
  parseLoginStore,
  validCredential,
  resetRefreshes() {
    refreshes.clear()
  },
}
