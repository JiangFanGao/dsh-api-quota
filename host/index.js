import { createPendingLogin, deleteStoredCredential, isSupportedRegion, LoginError } from './login.js'
import { createQuotaService } from './quota.js'

export const name = 'dsh-api-quota'
export const inject = ['webServer']

const ROUTE_PREFIX = '/dsh-api-quota'
const SNAPSHOT_PATH = `${ROUTE_PREFIX}/snapshot`
const LOGIN_START_PATH = `${ROUTE_PREFIX}/login/start`
const LOGIN_POLL_PATH = `${ROUTE_PREFIX}/login/poll`
const LOGIN_CANCEL_PATH = `${ROUTE_PREFIX}/login/cancel`
const LOGIN_SIGNOUT_PATH = `${ROUTE_PREFIX}/login/signout`
const MAX_BODY_BYTES = 4096

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...extraHeaders,
  })
  res.end(JSON.stringify(payload))
}

/**
 * The login routes change server-side state, so a page on another origin must
 * not be able to trigger them. A custom header cannot be sent by a cross-site
 * form post, and the browser's own fetch metadata is honoured when present.
 */
function isSameOriginRequest(req) {
  const site = req.headers['sec-fetch-site']
  if (typeof site === 'string' && site !== '' && site !== 'same-origin' && site !== 'none') return false
  const origin = req.headers.origin
  if (typeof origin === 'string' && origin !== '') {
    const host = req.headers.host
    if (typeof host !== 'string' || host === '') return false
    try {
      if (new URL(origin).host !== host) return false
    } catch {
      return false
    }
  }
  return true
}

function hasPluginHeader(req) {
  return req.headers['x-dsh-api-quota'] === '1'
}

async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new LoginError('bad_request')
    chunks.push(chunk)
  }
  if (chunks.length === 0) return {}
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new LoginError('bad_request')
    return parsed
  } catch (error) {
    if (error instanceof LoginError) throw error
    throw new LoginError('bad_request')
  }
}

/**
 * Host half of the quota chip. The browser only receives the normalized,
 * credential-free snapshot; provider API calls happen here, server-side. The
 * login routes only start, poll, cancel or sign out of this plugin's own
 * MiniMax device-code sign-in; no token ever leaves the host.
 */
export function apply(ctx, config = {}) {
  const quota = createQuotaService(ctx, config)
  const pending = createPendingLogin()

  const handleLogin = async (req, res, url) => {
    if (req.method !== 'POST') {
      return sendJson(res, 405, { ok: false, error: 'method_not_allowed' }, { allow: 'POST' })
    }
    if (!hasPluginHeader(req) || !isSameOriginRequest(req)) {
      return sendJson(res, 403, { ok: false, error: 'forbidden' })
    }

    try {
      if (url.pathname === LOGIN_START_PATH) {
        const body = await readJsonBody(req)
        const region = body.region
        if (!isSupportedRegion(region)) return sendJson(res, 400, { ok: false, error: 'unsupported_region' })
        pending.cancel()
        const session = await pending.start(region, { timeoutMs: quota.config.requestTimeoutMs })
        return sendJson(res, 200, { ok: true, session })
      }

      if (url.pathname === LOGIN_POLL_PATH) {
        await readJsonBody(req)
        const result = await pending.poll({ timeoutMs: quota.config.requestTimeoutMs })
        if (result.state === 'signed-in') quota.invalidate()
        // Only the state and the server's own short message cross the wire.
        return sendJson(res, 200, {
          ok: true,
          state: result.state,
          ...(typeof result.message === 'string' && result.message ? { message: result.message.slice(0, 200) } : {}),
        })
      }

      if (url.pathname === LOGIN_CANCEL_PATH) {
        await readJsonBody(req)
        const cancelled = pending.cancel()
        return sendJson(res, 200, { ok: true, cancelled })
      }

      if (url.pathname === LOGIN_SIGNOUT_PATH) {
        const body = await readJsonBody(req)
        const region = body.region
        if (!isSupportedRegion(region)) return sendJson(res, 400, { ok: false, error: 'unsupported_region' })
        pending.cancel()
        const removed = await deleteStoredCredential(region)
        quota.invalidate()
        return sendJson(res, 200, { ok: true, removed })
      }

      return sendJson(res, 404, { ok: false, error: 'not_found' })
    } catch (error) {
      const code = error instanceof LoginError ? error.code : 'login_unavailable'
      // Never include upstream bodies or stack traces here: they can carry request data.
      process.stderr.write(`[dsh-api-quota] login request failed (${error?.name ?? 'Error'})\n`)
      const status = code === 'bad_request' ? 400 : code === 'unsupported_region' ? 400 : 502
      return sendJson(res, status, { ok: false, error: code })
    }
  }

  const handler = async (req, res) => {
    let url
    try {
      url = new URL(req.url ?? '/', 'http://localhost')
    } catch {
      return sendJson(res, 400, { ok: false, error: 'bad_request' })
    }

    if (url.pathname.startsWith(`${ROUTE_PREFIX}/login/`)) return handleLogin(req, res, url)

    if (url.pathname !== SNAPSHOT_PATH) {
      return sendJson(res, 404, { ok: false, error: 'not_found' })
    }
    if (req.method !== 'GET') {
      return sendJson(res, 405, { ok: false, error: 'method_not_allowed' }, { allow: 'GET' })
    }

    const forced = url.searchParams.get('refresh') === '1' || url.searchParams.get('force') === '1'
    try {
      const snapshot = await quota.getSnapshot({ force: forced })
      return sendJson(res, 200, snapshot)
    } catch (error) {
      // Do not include upstream error details here: they can contain request data.
      process.stderr.write(`[dsh-api-quota] snapshot failed (${error?.name ?? 'Error'})\n`)
      return sendJson(res, 500, { ok: false, error: 'quota_unavailable' })
    }
  }

  ctx.effect(() => {
    const unregister = ctx.webServer.register({ kind: 'prefix', path: ROUTE_PREFIX, handler })
    return () => {
      pending.cancel()
      quota.dispose()
      if (typeof unregister === 'function') unregister()
    }
  }, 'dsh-api-quota: routes')
}
