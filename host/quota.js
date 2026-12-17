/**
 * Reads the remaining balance of every configured model API that exposes a
 * balance endpoint, and projects it into a small, credential-free snapshot.
 *
 * Secrets only live inside this module's outgoing requests. Neither API keys
 * nor authorization headers are ever included in a snapshot, an error, or a
 * log line.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { resolvePluginToken } from './login.js'

/** Client identity sent with DeepSeek Account requests (kept out of the browser). */
const CLIENT_VERSION = '0.3.0-rc.3'
const PREFIX = 'dsh-api-quota'
const DECIMAL = /^-?\d+(?:\.\d+)?$/

const DEFAULTS = Object.freeze({
  cacheTtlSeconds: 120,
  refreshIntervalSeconds: 300,
  requestTimeoutMs: 15000,
})

function clampInt(value, fallback, min, max) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n)))
}

export function normalizeConfig(raw = {}) {
  return {
    cacheTtlSeconds: clampInt(raw?.cacheTtlSeconds, DEFAULTS.cacheTtlSeconds, 10, 3600),
    refreshIntervalSeconds: clampInt(raw?.refreshIntervalSeconds, DEFAULTS.refreshIntervalSeconds, 30, 3600),
    requestTimeoutMs: clampInt(raw?.requestTimeoutMs, DEFAULTS.requestTimeoutMs, 1000, 60000),
  }
}

class ProviderError extends Error {
  constructor(code, status) {
    super(code)
    this.name = 'QuotaProviderError'
    this.code = code
    if (status !== undefined) this.status = status
  }
}

function errorCode(error) {
  if (error instanceof ProviderError) return error.code
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'timeout'
  return 'network'
}

async function withTimeout(promise, ms) {
  let timer
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new ProviderError('timeout')), ms)
        if (typeof timer?.unref === 'function') timer.unref()
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

// ---------------------------------------------------------------------------
// Exact decimal helpers: balance values stay decimal strings end-to-end.
// ---------------------------------------------------------------------------

function decimalString(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null
    if (!String(value).includes('e') && !String(value).includes('E')) return String(value)
    return value.toFixed(20).replace(/\.?0+$/, '') || '0'
  }
  if (typeof value === 'string') {
    const text = value.trim()
    return DECIMAL.test(text) ? text : null
  }
  return null
}

function parseDecimal(value) {
  const text = decimalString(value)
  if (text === null) return null
  const negative = text.startsWith('-')
  const unsigned = negative ? text.slice(1) : text
  const dot = unsigned.indexOf('.')
  const integer = dot < 0 ? unsigned : unsigned.slice(0, dot)
  const fraction = dot < 0 ? '' : unsigned.slice(dot + 1)
  const digits = BigInt(integer + fraction)
  return { negative, digits, scale: fraction.length }
}

function formatScaled(digits, scale) {
  if (digits === 0n) {
    if (scale === 0) return '0'
    return `0.${'0'.repeat(scale)}`
  }
  const negative = digits < 0n
  let body = (negative ? -digits : digits).toString()
  if (scale > 0) {
    body = body.padStart(scale + 1, '0')
    body = `${body.slice(0, -scale)}.${body.slice(-scale)}`
  }
  return negative ? `-${body}` : body
}

export function addDecimals(values) {
  const parsed = values.map(parseDecimal)
  if (parsed.some(value => value === null)) return null
  const scale = parsed.reduce((max, value) => Math.max(max, value.scale), 0)
  let sum = 0n
  for (const value of parsed) {
    const digits = value.digits * (10n ** BigInt(scale - value.scale))
    sum += value.negative ? -digits : digits
  }
  return formatScaled(sum, scale)
}

function negateDecimal(text) {
  return text.startsWith('-') ? text.slice(1) : `-${text}`
}

// ---------------------------------------------------------------------------
// Normalization
// ---------------------------------------------------------------------------

function normalizeLinks(links) {
  if (!links || typeof links !== 'object') return undefined
  const result = {}
  for (const key of ['usageUrl', 'topUpUrl']) {
    const value = links[key]
    if (typeof value !== 'string') continue
    try {
      const url = new URL(value)
      if (url.protocol === 'https:' || url.protocol === 'http:') result[key] = url.toString()
    } catch {
      // Ignore malformed links rather than forwarding them to the UI.
    }
  }
  return Object.keys(result).length ? result : undefined
}

function normalizeParts(parts) {
  const result = {}
  for (const [key, value] of Object.entries(parts)) {
    const text = decimalString(value)
    if (text !== null) result[key] = text
  }
  return result
}

function walletCurrency(value) {
  return typeof value === 'string' && /^[A-Z]{3}$/.test(value) ? value : null
}

export function groupAccountWallets(normalWallets, bonusWallets) {
  const grouped = new Map()
  const add = (wallets, part) => {
    if (!Array.isArray(wallets)) throw new ProviderError('invalid_response')
    for (const wallet of wallets) {
      const currency = walletCurrency(wallet?.currency)
      const balance = decimalString(wallet?.balance)
      if (!currency || balance === null) throw new ProviderError('invalid_response')
      const group = grouped.get(currency) ?? { toppedUp: [], granted: [] }
      group[part].push(balance)
      grouped.set(currency, group)
    }
  }
  add(normalWallets, 'toppedUp')
  add(bonusWallets, 'granted')

  const balances = []
  for (const [currency, group] of grouped) {
    const toppedUp = group.toppedUp.length ? addDecimals(group.toppedUp) : undefined
    const granted = group.granted.length ? addDecimals(group.granted) : undefined
    const total = addDecimals([toppedUp ?? '0', granted ?? '0'])
    if (total === null) throw new ProviderError('invalid_response')
    balances.push({
      currency,
      total,
      parts: normalizeParts({ toppedUp, granted }),
    })
  }
  return balances
}

function parseDeepSeek(data) {
  if (!data || !Array.isArray(data.balance_infos)) throw new ProviderError('invalid_response')
  const balances = []
  for (const item of data.balance_infos) {
    const currency = walletCurrency(item?.currency)
    if (!currency) continue
    const toppedUp = decimalString(item.topped_up_balance)
    const granted = decimalString(item.granted_balance)
    let total = decimalString(item.total_balance)
    if (total === null && (toppedUp !== null || granted !== null)) {
      total = addDecimals([toppedUp ?? '0', granted ?? '0'])
    }
    if (total === null) continue
    balances.push({
      currency,
      total,
      parts: normalizeParts({ toppedUp, granted }),
    })
  }
  if (balances.length === 0) throw new ProviderError('invalid_response')
  return balances
}

/**
 * MiniMax Code reports membership credits, not currency. Prefer the credit
 * pool summary; the flat fields are the legacy view used only when the summary
 * is absent (they can read zero after an account migrates to the pool).
 */
export function parseMiniMaxCredits(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new ProviderError('invalid_response')
  const summary = data.op_credit_summary
  if (summary && typeof summary === 'object' && !Array.isArray(summary)) {
    const total = decimalString(summary.total_remaining_amount)
    if (total !== null) {
      const purchased = decimalString(summary.purchased_remaining_amount) ?? '0'
      const free = decimalString(summary.free_remaining_amount)
        ?? addDecimals([total, negateDecimal(purchased)])
      if (free === null) throw new ProviderError('invalid_response')
      return [{
        unit: 'credits',
        total,
        parts: normalizeParts({ purchased, free }),
      }]
    }
  }
  const legacy = decimalString(data.opcredit_balance) ?? decimalString(data.total_remains_credit)
  if (legacy !== null) {
    return [{ unit: 'credits', total: legacy, parts: { purchased: '0', free: legacy } }]
  }
  throw new ProviderError('invalid_response')
}

function finiteNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (typeof value !== 'string' || value.trim() === '') return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function finitePercent(value) {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed.endsWith('%')) return finiteNumber(trimmed.slice(0, -1).trim())
  }
  return finiteNumber(value)
}

/**
 * Reads the plan's two metered windows. The maintained quota endpoint reports
 * the share remaining; the older endpoint reports the share used. Normalize
 * both into remaining percentages so the popover never flips its meaning when
 * the upstream changes paths. Status 3 explicitly means the window is
 * unlimited (there is no percentage to show).
 */
export function parseMiniMaxWindows(document) {
  if (!document || typeof document !== 'object' || Array.isArray(document)) {
    throw new ProviderError('invalid_response')
  }
  const remains = document.model_remains
  if (!Array.isArray(remains) || remains.length === 0) throw new ProviderError('invalid_response')
  const entry = remains.find(item => item && typeof item === 'object' && item.model_name === 'general')
    ?? remains.find(item => item && typeof item === 'object')
  if (!entry) throw new ProviderError('invalid_response')

  function readWindow(id, keys) {
    if (finiteNumber(entry[keys.status]) === 3) return { id, unlimited: true }
    let remaining = finitePercent(entry[keys.remaining])
    const used = finitePercent(entry[keys.used])
    if (remaining === undefined && used !== undefined) remaining = 100 - used
    const start = finiteNumber(entry[keys.start])
    const reset = finiteNumber(entry[keys.end])
    if (remaining === undefined || start === undefined || reset === undefined || reset <= start) {
      throw new ProviderError('invalid_response')
    }
    const clamped = Math.max(0, Math.min(100, remaining))
    return {
      id,
      remainingPercent: clamped,
      usedPercent: Math.max(0, 100 - clamped),
      startAt: start,
      resetAt: reset,
    }
  }

  return [
    readWindow('interval', {
      status: 'current_interval_status',
      remaining: 'current_interval_remaining_percent',
      used: 'current_interval_used_percent',
      start: 'start_time',
      end: 'end_time',
    }),
    readWindow('weekly', {
      status: 'current_weekly_status',
      remaining: 'current_weekly_remaining_percent',
      used: 'current_weekly_used_percent',
      start: 'weekly_start_time',
      end: 'weekly_end_time',
    }),
  ]
}

/**
 * Parses one page of the account's reset cards. Card ids and business numbers
 * are capability material and are deliberately discarded here: the plugin only
 * needs the usable deadlines to report how many cards remain. Malformed cards
 * are skipped like the desktop application does; an entirely unexpected page
 * shape is an error rather than "zero cards".
 */
export function parseMiniMaxResetCardPage(document) {
  if (!document || typeof document !== 'object' || Array.isArray(document)) {
    throw new ProviderError('invalid_response')
  }
  const code = miniMaxResponseCode(document)
  if (code === MINIMAX_PLAN_KEY_REJECTED_CODE) throw new ProviderError('unauthorized')
  if (code !== undefined && code !== 0) throw new ProviderError('invalid_response')

  let total
  if (document.total !== undefined) {
    total = finiteNumber(document.total)
    if (total === undefined || !Number.isInteger(total) || total < 0) throw new ProviderError('invalid_response')
  }
  // The live endpoint omits the cards property entirely for an empty account.
  if (document.cards === undefined && total === 0) return { cards: [], total: 0 }
  if (!Array.isArray(document.cards)) throw new ProviderError('invalid_response')

  const cards = []
  for (const entry of document.cards) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue
    const id = typeof entry.card_id === 'string' ? entry.card_id.trim() : ''
    const expiresAt = finiteNumber(entry.expire_time)
    if (!id || expiresAt === undefined || expiresAt <= 0) continue
    cards.push({ expiresAt })
  }
  return { cards, ...(total === undefined ? {} : { total }) }
}

function succeed(provider, balances, extra = {}) {
  return {
    ...provider,
    status: 'ready',
    balances,
    updatedAt: Date.now(),
    ...extra,
  }
}

function fail(provider, code, extra = {}) {
  return {
    ...provider,
    status: 'failed',
    balances: [],
    updatedAt: Date.now(),
    error: { code },
    ...extra,
  }
}

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------

async function requestJson(url, headers, timeoutMs, request = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let response
  try {
    response = await fetch(url, {
      method: request.method ?? 'GET',
      headers: { accept: 'application/json', ...headers },
      ...(request.body === undefined ? {} : { body: request.body }),
      redirect: 'error',
      signal: controller.signal,
    })
  } catch (error) {
    if (controller.signal.aborted) throw new ProviderError('timeout')
    throw new ProviderError('network')
  } finally {
    clearTimeout(timer)
  }

  if (response.status === 401 || response.status === 403) throw new ProviderError('unauthorized', response.status)
  if (response.status === 429) throw new ProviderError('rate_limited', response.status)
  if (!response.ok) throw new ProviderError('http', response.status)

  try {
    return await response.json()
  } catch {
    throw new ProviderError('invalid_response')
  }
}

function bearerHeaders(key) {
  return { authorization: `Bearer ${key}` }
}

function originFor(baseURL) {
  return new URL(baseURL).origin
}

const MINIMAX_CODE_HOSTS = Object.freeze({
  cn: 'https://agent.minimax.cn',
  io: 'https://agent.minimax.io',
  com: 'https://agent.minimaxi.com',
})

const MINIMAX_MEMBERSHIP_PATH = '/matrix/api/v1/commerce/get_membership_info'
const MINIMAX_OPEN_HOST = 'https://www.minimaxi.com'
const MINIMAX_PLAN_CREDIT_PATH = '/backend/account/token_plan_credit'
const MINIMAX_PLAN_REMAINS_PATH = '/v1/token_plan/remains'
const MINIMAX_REMAINS_PERCENT_PATH = '/backend/account/token_plan/remains_percent'
const MINIMAX_RESET_CARD_LIST_PATH = '/backend/account/reset_card/list'
const MINIMAX_RESET_CARD_PAGE_SIZE = 20
const MINIMAX_RESET_CARD_MAX_PAGES = 5
const MINIMAX_NO_SUBSCRIPTION_CODE = 2062
const MINIMAX_PLAN_KEY_REJECTED_CODE = 1004
const MINIMAX_DESKTOP_QUERY = 'business=Agent&device_platform=desktop'
const LAST_KNOWN_VERSION = 1

function miniMaxResponseCode(data) {
  return finiteNumber(data?.base_resp?.status_code)
}

export function minimaxCodeRegion(baseURL) {
  try {
    const url = new URL(baseURL)
    if (url.protocol !== 'https:') return null
    const host = url.hostname.toLowerCase()
    if (host === 'agent.minimax.cn') return 'cn'
    if (host === 'agent.minimax.io') return 'io'
    if (host === 'agent.minimaxi.com') return 'com'
    return null
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Official top-up pages
//
// A card should be able to send the user straight to the provider's own billing
// page instead of making them hunt for it. Only pages published by the provider
// itself are listed; a provider without a known page gets no link rather than a
// guessed one. Region is derived from the configured base URL, never from the
// browser, so an account always lands on the console that owns its balance.
// ---------------------------------------------------------------------------

const TOP_UP_URLS = Object.freeze({
  deepseek: 'https://platform.deepseek.com/top_up',
  openrouter: 'https://openrouter.ai/settings/credits',
  moonshot: Object.freeze({
    cn: 'https://platform.kimi.com/console/account',
    global: 'https://platform.kimi.ai/console/account',
  }),
  siliconflow: Object.freeze({
    cn: 'https://cloud.siliconflow.cn/expensebill',
    global: 'https://cloud.siliconflow.com/expensebill',
  }),
  minimaxCode: Object.freeze({
    cn: 'https://platform.minimax.cn/console/plan',
    io: 'https://platform.minimax.io/console/plan',
    // The international console serves the plan page from the cn host.
    com: 'https://platform.minimax.cn/console/plan',
  }),
})

function hostnameOf(baseURL) {
  try {
    const url = new URL(baseURL)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
    return url.hostname.replace(/^\[|\]$/g, '').toLowerCase()
  } catch {
    return ''
  }
}

/** The provider's own top-up page for a kind, or undefined when none is known. */
export function topUpUrlFor(kind, baseURL) {
  switch (kind) {
    case 'deepseek-account':
    case 'deepseek-api-key':
    case 'deepseek-compatible':
      return TOP_UP_URLS.deepseek
    case 'openrouter':
      return TOP_UP_URLS.openrouter
    case 'moonshot':
      return hostnameOf(baseURL).endsWith('.moonshot.ai')
        ? TOP_UP_URLS.moonshot.global
        : TOP_UP_URLS.moonshot.cn
    case 'siliconflow':
      return hostnameOf(baseURL).endsWith('.siliconflow.com')
        ? TOP_UP_URLS.siliconflow.global
        : TOP_UP_URLS.siliconflow.cn
    case 'minimax-code': {
      const region = minimaxCodeRegion(baseURL)
      return region ? TOP_UP_URLS.minimaxCode[region] : undefined
    }
    default:
      return undefined
  }
}

/**
 * Attaches the official top-up page to every card that has none. A link the
 * host already supplied wins, and the result goes through the same
 * normalization as service links so only http(s) URLs ever reach the UI.
 */
export function applyTopUpLinks(providers, candidates = []) {
  const byId = new Map()
  for (const candidate of Array.isArray(candidates) ? candidates : []) {
    if (typeof candidate?.id === 'string' && candidate.id) byId.set(candidate.id, candidate)
  }
  for (const provider of Array.isArray(providers) ? providers : []) {
    if (!provider || typeof provider !== 'object') continue
    const existing = provider.links && typeof provider.links === 'object' ? provider.links : {}
    if (typeof existing.topUpUrl === 'string' && existing.topUpUrl) continue
    const candidate = byId.get(provider.id)
    const url = topUpUrlFor(provider.kind, candidate?.baseURL)
    if (!url) continue
    const links = normalizeLinks({ ...existing, topUpUrl: url })
    if (links) provider.links = links
  }
  return providers
}

/**
 * Reads the desktop app's credential without ever refreshing or writing it.
 * Its OAuth refresh token rotates and the app owns the lock around both auth
 * files, so a read-only quota check must not mint or persist a replacement.
 * The shape of auth-state.json changed across app releases: a missing state is
 * fine, while a state that says the app is replacing or has revoked the login
 * is reported as needing the app to sign in again.
 */
export function parseMiniMaxCredential(authText, stateText, now = Date.now()) {
  let auth
  try {
    auth = JSON.parse(authText)
  } catch {
    return { state: 'reauth_required' }
  }
  const records = auth?.records
  if (!records || typeof records !== 'object' || Array.isArray(records)) return { state: 'reauth_required' }

  let desktop
  if (typeof stateText === 'string') {
    try {
      const parsed = JSON.parse(stateText)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) desktop = parsed
    } catch {
      // Older app versions have no state file; an unreadable optional state is
      // not a reason to reject an otherwise valid credential.
    }
  }
  if (desktop) {
    if (desktop.storeKind !== undefined && desktop.storeKind !== 'file') return { state: 'reauth_required' }
    if (desktop.status !== undefined && desktop.status !== 'authenticated') return { state: 'reauth_required' }
  }

  let best
  let bestScore = -1
  for (const entry of Object.values(records)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue
    const token = typeof entry.accessToken === 'string' ? entry.accessToken.trim() : ''
    if (!token || !/^[\x21-\x7e]+$/.test(token)) continue
    let score = 0
    if (entry.clientId === 'mcode-public') score += 2
    if (typeof desktop?.generation === 'number' && entry.generation === desktop.generation) score += 1
    if (score > bestScore) {
      best = entry
      bestScore = score
    }
  }
  if (!best) return { state: 'reauth_required' }
  if (typeof desktop?.generation === 'number' && typeof best.generation === 'number'
    && desktop.generation !== best.generation) return { state: 'reauth_required' }
  if (typeof best.expiresAtMs === 'number' && Number.isFinite(best.expiresAtMs) && best.expiresAtMs <= now) {
    return { state: 'reauth_required' }
  }
  return { state: 'ok', token: best.accessToken.trim() }
}

async function readMiniMaxCredential(region, now = Date.now()) {
  const dataDir = process.env.MINIMAX_DATA_DIR || process.env.MAVIS_DATA_DIR || join(homedir(), '.minimax')
  const directory = join(dataDir, 'auth', 'prod', region, 'mcode-public')
  let authText
  try {
    authText = await readFile(join(directory, 'auth.json'), 'utf8')
  } catch {
    return { state: 'reauth_required' }
  }
  let stateText
  try {
    stateText = await readFile(join(directory, 'auth-state.json'), 'utf8')
  } catch {
    // The state file is optional on older desktop-app versions.
  }
  return parseMiniMaxCredential(authText, stateText, now)
}

/**
 * Reads 5-hour and weekly plan windows without exposing the short-lived plan
 * key returned by the desktop credit-pool endpoint. The maintained endpoint
 * needs that derived key; an older endpoint accepts the OAuth bearer directly
 * and remains a fallback for accounts without a plan key. Neither credential
 * is logged, cached in the snapshot, or written back to the desktop app.
 */
async function collectMiniMaxWindows(credential, config) {
  let primaryError
  try {
    const pool = await requestJson(
      `${MINIMAX_OPEN_HOST}${MINIMAX_PLAN_CREDIT_PATH}?${MINIMAX_DESKTOP_QUERY}`,
      bearerHeaders(credential.token),
      config.requestTimeoutMs,
    )
    const poolCode = miniMaxResponseCode(pool)
    if (poolCode === MINIMAX_NO_SUBSCRIPTION_CODE) return { state: 'none' }
    if (poolCode !== undefined && poolCode !== 0) throw new ProviderError('invalid_response')
    const planKey = typeof pool?.api_key === 'string' ? pool.api_key.trim() : ''
    if (planKey) {
      try {
        const data = await requestJson(
          `${MINIMAX_OPEN_HOST}${MINIMAX_PLAN_REMAINS_PATH}`,
          { ...bearerHeaders(planKey), 'content-type': 'application/json' },
          config.requestTimeoutMs,
        )
        const code = miniMaxResponseCode(data)
        if (code === MINIMAX_NO_SUBSCRIPTION_CODE) return { state: 'none' }
        if (code !== undefined && code !== 0) {
          throw new ProviderError(code === MINIMAX_PLAN_KEY_REJECTED_CODE ? 'unauthorized' : 'invalid_response')
        }
        return { state: 'ok', windows: parseMiniMaxWindows(data) }
      } catch (error) {
        primaryError = error
      }
    }
  } catch (error) {
    primaryError = error
  }

  try {
    const legacy = await requestJson(
      `${MINIMAX_OPEN_HOST}${MINIMAX_REMAINS_PERCENT_PATH}?${MINIMAX_DESKTOP_QUERY}`,
      bearerHeaders(credential.token),
      config.requestTimeoutMs,
    )
    const code = miniMaxResponseCode(legacy)
    if (code === MINIMAX_NO_SUBSCRIPTION_CODE) return { state: 'none' }
    if (code !== undefined && code !== 0) throw new ProviderError('invalid_response')
    return { state: 'ok', windows: parseMiniMaxWindows(legacy) }
  } catch (error) {
    throw primaryError ?? error
  }
}

/**
 * Counts the account's usable reset cards. This endpoint accepts the desktop
 * OAuth bearer directly (not the short-lived plan key). Only public deadlines
 * leave this function; card ids and outbound business ids stay in memory.
 */
async function collectMiniMaxResetCards(credential, config) {
  const expiries = []
  let total
  for (let page = 1; page <= MINIMAX_RESET_CARD_MAX_PAGES; page += 1) {
    const query = new URLSearchParams({
      page: String(page),
      size: String(MINIMAX_RESET_CARD_PAGE_SIZE),
    })
    const data = await requestJson(
      `${MINIMAX_OPEN_HOST}${MINIMAX_RESET_CARD_LIST_PATH}?${query}`,
      bearerHeaders(credential.token),
      config.requestTimeoutMs,
    )
    const parsed = parseMiniMaxResetCardPage(data)
    if (parsed.total !== undefined) total = parsed.total
    for (const card of parsed.cards) expiries.push(card.expiresAt)
    if (parsed.cards.length === 0) break
    if (total !== undefined && expiries.length >= total) break
  }
  const now = Date.now()
  const expiresAt = expiries.filter(expiresAt => expiresAt > now).sort((a, b) => a - b)
  return { state: 'ok', remaining: expiresAt.length, expiresAt }
}

// ---------------------------------------------------------------------------
// Provider adapters
// ---------------------------------------------------------------------------

async function collectMiniMaxCode(candidate, config, provider) {
  const region = minimaxCodeRegion(candidate.baseURL)
  if (!region) return fail(provider, 'unsupported')

  const membershipUrl = `${MINIMAX_CODE_HOSTS[region]}${MINIMAX_MEMBERSHIP_PATH}`
  const loadMembership = token => requestJson(
    membershipUrl,
    { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    config.requestTimeoutMs,
    { method: 'POST', body: '{}' },
  )
  const isRejected = error => error instanceof ProviderError && error.code === 'unauthorized'

  // The desktop app owns its token and the lock around it, so this plugin never
  // renews or rewrites it. Its own device-code sign-in is the independent
  // fallback: it reads no desktop auth file and never touches the desktop token.
  const pluginToken = async () => {
    try {
      const plugin = await resolvePluginToken(region, { timeoutMs: config.requestTimeoutMs })
      return plugin.state === 'ok' && typeof plugin.token === 'string' ? plugin.token : undefined
    } catch {
      return undefined
    }
  }

  let token
  let source
  try {
    const desktop = await readMiniMaxCredential(region)
    if (desktop?.state === 'ok' && typeof desktop.token === 'string') {
      token = desktop.token
      source = 'desktop'
    }
  } catch {
    // An unreadable desktop credential is the same situation as a missing one.
  }

  if (!token) {
    token = await pluginToken()
    source = 'plugin'
  }
  if (!token) {
    return fail(provider, 'reauth_required', { auth: { source: 'none', region, signIn: true } })
  }

  let data
  try {
    data = await loadMembership(token)
  } catch (error) {
    if (!isRejected(error) || source !== 'desktop') {
      // An OAuth session the upstream no longer accepts has the same remedy as a
      // locally expired one: sign in again, from the desktop app or from this
      // plugin's own device-code login.
      return fail(provider, isRejected(error) ? 'reauth_required' : errorCode(error), {
        auth: { source, region, signIn: true },
      })
    }
    // The desktop token still looks valid on disk but the upstream has dropped
    // it. Use this plugin's own sign-in instead of asking for the desktop app.
    token = await pluginToken()
    if (!token) return fail(provider, 'reauth_required', { auth: { source: 'none', region, signIn: true } })
    source = 'plugin'
    try {
      data = await loadMembership(token)
    } catch (retryError) {
      return fail(provider, isRejected(retryError) ? 'reauth_required' : errorCode(retryError), {
        auth: { source: 'plugin', region, signIn: true },
      })
    }
  }

  const credential = { token }
  const result = succeed(provider, parseMiniMaxCredits(data), { auth: { source, region, signIn: true } })
  const [quota, resetCards] = await Promise.allSettled([
    collectMiniMaxWindows(credential, config),
    collectMiniMaxResetCards(credential, config),
  ])
  // A plan-window or reset-card failure must not hide a balance that did load.
  result.quota = quota.status === 'fulfilled'
    ? quota.value
    : { state: 'unavailable', error: { code: errorCode(quota.reason) } }
  result.resetCards = resetCards.status === 'fulfilled'
    ? resetCards.value
    : { state: 'unavailable', error: { code: errorCode(resetCards.reason) } }
  return result
}

// ---------------------------------------------------------------------------
// Last-known MiniMax data
//
// An OAuth token can expire before the desktop app gets a chance to renew it.
// That should not make an already fetched balance disappear. Keep only the
// public snapshot fields, and always mark restored data as stale; credentials
// and derived plan keys are deliberately never part of this store.
// ---------------------------------------------------------------------------

function lastKnownPath() {
  const override = process.env.DSH_API_QUOTA_STATE_FILE
  if (typeof override === 'string' && override.trim()) return override
  return join(homedir(), '.dsh', 'storages', 'dsh-api-quota', 'last-known.json')
}

function publicMiniMaxEntry(provider) {
  if (provider?.status !== 'ready' || provider.kind !== 'minimax-code' || provider.stale) return null
  if (!Array.isArray(provider.balances) || provider.balances.length === 0) return null
  if (!Number.isFinite(provider.updatedAt)) return null
  const entry = {
    kind: 'minimax-code',
    name: typeof provider.name === 'string' && provider.name ? provider.name : 'MiniMax Code',
    balances: provider.balances.map(balance => ({
      unit: balance.unit,
      currency: balance.currency,
      total: balance.total,
      ...(balance.parts ? { parts: { ...balance.parts } } : {}),
    })),
    updatedAt: provider.updatedAt,
  }
  if (provider.quota && typeof provider.quota === 'object') {
    if (provider.quota.state === 'ok' && Array.isArray(provider.quota.windows)) {
      entry.quota = {
        state: 'ok',
        windows: provider.quota.windows.map(window => ({ ...window })),
      }
    } else if (provider.quota.state === 'none') {
      entry.quota = { state: 'none' }
    } else {
      entry.quota = {
        state: 'unavailable',
        error: { code: typeof provider.quota.error?.code === 'string' ? provider.quota.error.code : 'unavailable' },
      }
    }
  }
  if (provider.resetCards && typeof provider.resetCards === 'object') {
    if (provider.resetCards.state === 'ok' && Array.isArray(provider.resetCards.expiresAt)) {
      entry.resetCards = {
        state: 'ok',
        expiresAt: provider.resetCards.expiresAt
          .filter(expiresAt => Number.isFinite(expiresAt) && expiresAt > 0)
          .sort((a, b) => a - b),
      }
    } else if (provider.resetCards.state === 'unavailable') {
      entry.resetCards = {
        state: 'unavailable',
        error: { code: typeof provider.resetCards.error?.code === 'string' ? provider.resetCards.error.code : 'unavailable' },
      }
    }
  }
  if (provider.links && typeof provider.links === 'object') {
    entry.links = {}
    for (const key of ['usageUrl', 'topUpUrl']) {
      if (typeof provider.links[key] === 'string') entry.links[key] = provider.links[key]
    }
  }
  if (typeof provider.flags?.insufficient === 'boolean') {
    entry.flags = { insufficient: provider.flags.insufficient }
  }
  return entry
}

async function readLastKnown() {
  try {
    const parsed = JSON.parse(await readFile(lastKnownPath(), 'utf8'))
    if (parsed?.version !== LAST_KNOWN_VERSION || !parsed.providers || typeof parsed.providers !== 'object') return null
    return parsed
  } catch {
    return null
  }
}

async function rememberMiniMaxProviders(providers) {
  const fresh = providers.filter(provider => publicMiniMaxEntry(provider))
  if (fresh.length === 0) return
  const store = (await readLastKnown()) || { version: LAST_KNOWN_VERSION, providers: {} }
  let changed = false
  for (const provider of fresh) {
    if (typeof provider.id !== 'string' || !provider.id) continue
    store.providers[provider.id] = publicMiniMaxEntry(provider)
    changed = true
  }
  if (!changed) return
  const path = lastKnownPath()
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, JSON.stringify({ version: LAST_KNOWN_VERSION, providers: store.providers }, null, 2) + '\n', 'utf8')
}

/**
 * A cached usage window is useful only while its current period is still open.
 * An unlimited window has no finite period, so it never expires by itself.
 */
export function usableCachedQuota(quota, now = Date.now()) {
  if (!quota || typeof quota !== 'object') return undefined
  if (quota.state === 'none') return { state: 'none' }
  if (quota.state !== 'ok' || !Array.isArray(quota.windows)) {
    return {
      state: 'unavailable',
      error: { code: typeof quota.error?.code === 'string' ? quota.error.code : 'unavailable' },
    }
  }
  const windows = quota.windows.filter(window => {
    if (!window || typeof window !== 'object') return false
    if (window.unlimited === true) return true
    return Number.isFinite(window.resetAt) && window.resetAt > now && Number.isFinite(window.remainingPercent)
  }).map(window => ({ ...window }))
  if (windows.length === 0) return { state: 'unavailable', error: { code: 'expired' } }
  return { state: 'ok', windows }
}

/**
 * Restore only cards whose deadline is still in the future. The count therefore
 * decreases with wall-clock time even when the cached OAuth session is stale.
 */
export function usableCachedResetCards(resetCards, now = Date.now()) {
  if (!resetCards || typeof resetCards !== 'object') return undefined
  if (resetCards.state === 'unavailable') {
    return {
      state: 'unavailable',
      error: { code: typeof resetCards.error?.code === 'string' ? resetCards.error.code : 'unavailable' },
    }
  }
  if (resetCards.state !== 'ok' || !Array.isArray(resetCards.expiresAt)) {
    return { state: 'unavailable', error: { code: 'invalid_response' } }
  }
  const expiresAt = resetCards.expiresAt
    .filter(expiresAt => Number.isFinite(expiresAt) && expiresAt > now)
    .sort((a, b) => a - b)
  return { state: 'ok', remaining: expiresAt.length, expiresAt }
}

async function restoreLastKnownMiniMax(providers, now = Date.now()) {
  const needsFallback = providers.some(provider => provider.kind === 'minimax-code'
    && provider.status === 'failed' && provider.error?.code === 'reauth_required')
  if (!needsFallback) return
  const store = await readLastKnown()
  if (!store) return

  for (let index = 0; index < providers.length; index += 1) {
    const provider = providers[index]
    if (provider.kind !== 'minimax-code' || provider.status !== 'failed' || provider.error?.code !== 'reauth_required') continue
    const cached = store.providers[provider.id]
    if (!cached || cached.kind !== 'minimax-code' || !Array.isArray(cached.balances) || cached.balances.length === 0) continue
    if (!Number.isFinite(cached.updatedAt) || cached.updatedAt <= 0) continue

    const balances = cached.balances.filter(balance => balance && typeof balance === 'object' && balance.total != null)
    if (balances.length === 0) continue
    const restored = {
      id: provider.id,
      kind: provider.kind,
      name: typeof cached.name === 'string' && cached.name ? cached.name : provider.name,
      status: 'ready',
      balances: balances.map(balance => ({
        ...balance,
        ...(balance.parts && typeof balance.parts === 'object' ? { parts: { ...balance.parts } } : {}),
      })),
      updatedAt: cached.updatedAt,
      stale: true,
      staleReason: 'reauth_required',
      active: provider.active,
    }
    if (provider.auth && typeof provider.auth === 'object') restored.auth = { ...provider.auth }
    if (cached.quota !== undefined) restored.quota = usableCachedQuota(cached.quota, now)
    if (cached.resetCards !== undefined) restored.resetCards = usableCachedResetCards(cached.resetCards, now)
    if (cached.links && typeof cached.links === 'object') restored.links = { ...cached.links }
    if (cached.flags && typeof cached.flags === 'object') restored.flags = { ...cached.flags }
    providers[index] = restored
  }
}

async function collectAccount(ctx, config) {
  const service = ctx.get('deepseekAccount')
  if (!service || typeof service.getState !== 'function' || typeof service.getBalance !== 'function') return null

  const provider = {
    id: 'deepseek-account',
    kind: 'deepseek-account',
    name: 'DeepSeek Account',
  }

  let state
  let links
  try {
    state = await withTimeout(service.getState(), config.requestTimeoutMs)
    links = normalizeLinks(state?.links)
  } catch (error) {
    return fail(provider, errorCode(error))
  }
  if (state?.status !== 'credential-stored') return null

  try {
    const balance = await withTimeout(service.getBalance({
      version: CLIENT_VERSION,
      locale: 'zh-CN',
      timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60,
    }), config.requestTimeoutMs)
    if (balance === null) return fail(provider, 'signed_out', links ? { links } : {})
    if (balance?.status === 'failed') return fail(provider, 'unavailable', links ? { links } : {})
    if (balance?.status !== 'ready') return fail(provider, 'invalid_response', links ? { links } : {})
    const balances = groupAccountWallets(balance.value, balance.bonusWallets)
    return succeed(provider, balances, links ? { links } : {})
  } catch (error) {
    return fail(provider, errorCode(error), links ? { links } : {})
  }
}

async function collectDeepSeekApiKey(ctx, config) {
  const service = ctx.get('deepseekAuth')
  if (!service || typeof service.authorize !== 'function') return null

  const provider = {
    id: 'deepseek-api-key',
    kind: 'deepseek-api-key',
    name: 'DeepSeek API Key',
  }

  let configured = false
  try {
    const credentials = ctx.get('credentials')
    if (credentials && typeof credentials.describe === 'function') {
      const info = await withTimeout(credentials.describe('DEEPSEEK_API_KEY'), config.requestTimeoutMs)
      configured = info?.configured === true
    }
  } catch {
    configured = false
  }

  let authorization
  try {
    authorization = await withTimeout(
      service.authorize({
        consumer: PREFIX,
        accepts: ['api-key'],
        billing: 'api-key',
        destination: { path: '/user/balance' },
      }),
      config.requestTimeoutMs,
    )
  } catch (error) {
    if (!configured) return null
    return fail(provider, 'unusable_key')
  }
  if (!authorization) return null

  try {
    const data = await requestJson(authorization.endpoint, authorization.headers ?? {}, config.requestTimeoutMs)
    const balances = parseDeepSeek(data)
    return succeed(provider, balances, data.is_available === false ? { flags: { insufficient: true } } : {})
  } catch (error) {
    return fail(provider, errorCode(error))
  }
}

function classifyBaseURL(baseURL) {
  if (minimaxCodeRegion(baseURL)) return 'minimax-code'
  let url
  try {
    url = new URL(baseURL)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase()
  if (host === 'api.deepseek.com') return 'deepseek-compatible'
  if (host === 'openrouter.ai' || host.endsWith('.openrouter.ai')) return 'openrouter'
  if (host === 'api.moonshot.cn' || host === 'api.moonshot.ai'
    || host.endsWith('.moonshot.cn') || host.endsWith('.moonshot.ai')) return 'moonshot'
  if (host === 'api.siliconflow.cn' || host === 'api.siliconflow.com'
    || host.endsWith('.siliconflow.cn') || host.endsWith('.siliconflow.com')) return 'siliconflow'
  return null
}

function isLocalBaseURL(baseURL) {
  try {
    const host = new URL(baseURL).hostname.replace(/^\[|\]$/g, '').toLowerCase()
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '0.0.0.0'
  } catch {
    return false
  }
}

function displayName(kind, fallback) {
  if (typeof fallback === 'string' && fallback.trim()) return fallback.trim()
  switch (kind) {
    case 'deepseek-compatible': return 'DeepSeek API'
    case 'openrouter': return 'OpenRouter'
    case 'moonshot': return 'Moonshot / Kimi'
    case 'siliconflow': return 'SiliconFlow'
    case 'minimax-code': return 'MiniMax Code'
    default: return 'Model API'
  }
}

async function resolveApiKey(ctx, ref, timeoutMs) {
  const credentials = ctx.get('credentials')
  if (!credentials || typeof credentials.resolve !== 'function') return null
  const credential = await withTimeout(credentials.resolve(ref), timeoutMs)
  const value = credential?.value
  if (typeof value !== 'string' || !value.trim()) return null
  return value.trim()
}

async function collectCustomCandidate(ctx, candidate, config, provider) {
  if (candidate.kind === 'minimax-code') return collectMiniMaxCode(candidate, config, provider)
  if (!candidate.apiKeyEnv) return null
  let key
  try {
    key = await resolveApiKey(ctx, candidate.apiKeyEnv, config.requestTimeoutMs)
  } catch (error) {
    return fail(provider, errorCode(error))
  }
  if (!key) return null

  try {
    let data
    if (candidate.kind === 'deepseek-compatible') {
      data = await requestJson(`${originFor(candidate.baseURL)}/user/balance`, bearerHeaders(key), config.requestTimeoutMs)
      const balances = parseDeepSeek(data)
      return succeed(provider, balances, data.is_available === false ? { flags: { insufficient: true } } : {})
    }

    if (candidate.kind === 'openrouter') {
      data = await requestJson(`${originFor(candidate.baseURL)}/api/v1/credits`, bearerHeaders(key), config.requestTimeoutMs)
      const credits = decimalString(data?.data?.total_credits)
      const usage = decimalString(data?.data?.total_usage)
      if (credits === null || usage === null) throw new ProviderError('invalid_response')
      const remaining = addDecimals([credits, negateDecimal(usage)])
      if (remaining === null) throw new ProviderError('invalid_response')
      return succeed(provider, [{
        currency: 'USD',
        total: remaining,
        parts: normalizeParts({ credits, spent: usage }),
      }])
    }

    if (candidate.kind === 'moonshot') {
      data = await requestJson(`${originFor(candidate.baseURL)}/v1/users/me/balance`, bearerHeaders(key), config.requestTimeoutMs)
      if (data?.code !== undefined && Number(data.code) !== 0) {
        throw new ProviderError(Number(data.code) === 401 || Number(data.code) === 403 ? 'unauthorized' : 'invalid_response')
      }
      const payload = data?.data
      const total = decimalString(payload?.available_balance)
      if (total === null) throw new ProviderError('invalid_response')
      return succeed(provider, [{
        currency: walletCurrency(payload?.currency) ?? 'CNY',
        total,
        parts: normalizeParts({ toppedUp: payload?.cash_balance, granted: payload?.voucher_balance }),
      }])
    }

    if (candidate.kind === 'siliconflow') {
      data = await requestJson(`${originFor(candidate.baseURL)}/v1/user/info`, bearerHeaders(key), config.requestTimeoutMs)
      if (data?.code !== undefined && Number(data.code) !== 20000) throw new ProviderError('invalid_response')
      const payload = data?.data
      const toppedUp = decimalString(payload?.chargeBalance)
      const granted = decimalString(payload?.balance)
      let total = decimalString(payload?.totalBalance)
      if (total === null && (toppedUp !== null || granted !== null)) total = addDecimals([toppedUp ?? '0', granted ?? '0'])
      if (total === null) throw new ProviderError('invalid_response')
      return succeed(provider, [{
        currency: walletCurrency(payload?.currency) ?? 'CNY',
        total,
        parts: normalizeParts({ toppedUp, granted }),
      }])
    }

    throw new ProviderError('unsupported')
  } catch (error) {
    return fail(provider, errorCode(error))
  }
}

// ---------------------------------------------------------------------------
// Discovery
// ---------------------------------------------------------------------------

const NON_PROVIDER_LLM_ROWS = new Set([
  'llm-pi-ai',
  'llm-deepseek',
  'llm-deepseek-account',
  'llm-pi-ai-models',
])

function isProviderProfile(value) {
  return Boolean(value) && typeof value === 'object'
    && typeof value.baseURL === 'string' && typeof value.api === 'string'
    && Array.isArray(value.models)
}

function discoverCandidates(descriptors, registered) {
  const candidates = []
  const seen = new Set()

  const findRegistered = (name, fallbackId) => {
    if (!Array.isArray(registered)) return undefined
    return registered.find(item => item?.name === name)
      ?? registered.find(item => item?.id === fallbackId)
  }

  const add = (candidate) => {
    if (!candidate.id || seen.has(candidate.id)) return
    seen.add(candidate.id)
    candidates.push(candidate)
  }

  for (const descriptor of descriptors) {
    const ns = typeof descriptor?.ns === 'string' ? descriptor.ns : ''
    const value = descriptor?.value
    if (!value || typeof value !== 'object') continue

    if (ns === 'llm-pi-ai' && value.providers && typeof value.providers === 'object') {
      for (const [route, profile] of Object.entries(value.providers)) {
        if (!isProviderProfile(profile)) continue
        const match = findRegistered(profile.displayName, route)
        const id = typeof match?.id === 'string' && match.id ? match.id : route
        add({
          id,
          name: displayName(classifyBaseURL(profile.baseURL), profile.displayName ?? match?.name ?? route),
          baseURL: profile.baseURL,
          api: profile.api,
          apiKeyEnv: typeof profile.apiKeyEnv === 'string' ? profile.apiKeyEnv : undefined,
          kind: classifyBaseURL(profile.baseURL),
          source: 'pi-ai',
        })
      }
      continue
    }

    if (ns.startsWith('llm-pi-ai-') && isProviderProfile(value)) {
      const fallbackId = ns.slice('llm-pi-ai-'.length)
      const match = findRegistered(value.displayName, fallbackId)
      const id = typeof match?.id === 'string' && match.id ? match.id : fallbackId
      const kind = classifyBaseURL(value.baseURL)
      add({
        id,
        name: displayName(kind, value.displayName ?? match?.name ?? fallbackId),
        baseURL: value.baseURL,
        api: value.api,
        apiKeyEnv: typeof value.apiKeyEnv === 'string' ? value.apiKeyEnv : undefined,
        kind,
        source: 'pi-ai-row',
      })
      continue
    }

    if (ns.startsWith('llm-') && !NON_PROVIDER_LLM_ROWS.has(ns) && isProviderProfile(value)) {
      const fallbackId = ns
      const match = findRegistered(value.displayName, fallbackId)
      const id = typeof match?.id === 'string' && match.id ? match.id : fallbackId
      const kind = classifyBaseURL(value.baseURL)
      add({
        id,
        name: displayName(kind, value.displayName ?? match?.name ?? id),
        baseURL: value.baseURL,
        api: value.api,
        apiKeyEnv: typeof value.apiKeyEnv === 'string' ? value.apiKeyEnv : undefined,
        kind,
        source: 'provider-row',
      })
    }
  }
  return candidates
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

/**
 * @param {object} ctx Cordis context (services are read lazily).
 * @param {object} rawConfig user config from the cordis patch.
 */
export function createQuotaService(ctx, rawConfig = {}) {
  const config = normalizeConfig(rawConfig)
  let cache
  let inflight
  let disposed = false

  const get = (name) => {
    try {
      return typeof ctx.get === 'function' ? ctx.get(name) : ctx[name]
    } catch {
      return undefined
    }
  }

  async function readState() {
    const settings = get('settings')
    let descriptors = []
    if (settings && typeof settings.describe === 'function') {
      const described = await settings.describe({ redactSecrets: true })
      if (Array.isArray(described)) descriptors = described
    }

    const defaultModel = descriptors.find(item => item?.ns === 'agent-default-model')?.value
    const activeProviderId = typeof defaultModel?.provider === 'string' ? defaultModel.provider : undefined

    let registered = []
    const llm = get('llm')
    if (llm && typeof llm.listProviders === 'function') {
      try {
        const listed = await llm.listProviders()
        if (Array.isArray(listed)) registered = listed
      } catch {
        // Provider metadata is only used for better names and selecting the default card.
      }
    }

    return {
      descriptors,
      candidates: discoverCandidates(descriptors, registered),
      activeProviderId,
    }
  }

  async function collect() {
    const state = await readState().catch(() => ({ descriptors: [], candidates: [], activeProviderId: undefined }))

    const supported = state.candidates.filter(candidate => candidate.kind !== null)
    const unsupported = state.candidates
      .filter(candidate => candidate.kind === null)
      .map(candidate => ({
        id: candidate.id,
        name: displayName(null, candidate.name),
        reason: isLocalBaseURL(candidate.baseURL) ? 'local' : 'unsupported',
      }))

    const tasks = [
      collectAccount(ctx, config),
      collectDeepSeekApiKey(ctx, config),
      ...supported.map(candidate => {
        const provider = {
          id: candidate.id,
          kind: candidate.kind,
          name: candidate.name,
        }
        return collectCustomCandidate(ctx, candidate, config, provider)
      }),
    ]

    const settled = await Promise.all(tasks.map(task => task.catch(error => {
      // A single malformed adapter response must never take down other cards.
      return {
        id: 'unknown', kind: 'unknown', name: 'Model API', status: 'failed', balances: [],
        updatedAt: Date.now(), error: { code: errorCode(error) },
      }
    })))
    const providers = settled.filter(Boolean)
    for (const provider of providers) {
      provider.active = provider.id === state.activeProviderId
        || (provider.kind === 'deepseek-api-key' && state.activeProviderId === 'deepseek')
    }

    const generatedAt = Date.now()
    try {
      // A missing or corrupt store is equivalent to no saved data. Neither disk
      // read nor write problems should ever take down an otherwise live quota.
      await restoreLastKnownMiniMax(providers, generatedAt)
    } catch {
      // Best-effort persistence only.
    }
    // After the restore, so a cached card also carries the link; before the
    // store is rewritten, so the last-known entry records it.
    applyTopUpLinks(providers, state.candidates)
    try {
      await rememberMiniMaxProviders(providers)
    } catch {
      // Best-effort persistence only.
    }
    return {
      ok: true,
      version: 1,
      generatedAt,
      activeProviderId: state.activeProviderId ?? null,
      providers,
      unsupported,
      config: {
        cacheTtlSeconds: config.cacheTtlSeconds,
        refreshIntervalSeconds: config.refreshIntervalSeconds,
      },
    }
  }

  async function getSnapshot({ force = false } = {}) {
    if (disposed) throw new Error('quota service disposed')
    const now = Date.now()
    if (!force && cache && now - cache.generatedAt < config.cacheTtlSeconds * 1000) return cache
    if (inflight) return inflight

    inflight = collect()
      .then(snapshot => {
        if (!disposed) cache = snapshot
        return snapshot
      })
      .finally(() => {
        inflight = undefined
      })
    return inflight
  }

  function dispose() {
    disposed = true
    cache = undefined
  }

  /** Drop the cached snapshot, e.g. after a sign-in or sign-out changed the credential. */
  function invalidate() {
    cache = undefined
  }

  return { getSnapshot, dispose, invalidate, config }
}

export const testing = {
  addDecimals,
  groupAccountWallets,
  parseDeepSeek,
  parseMiniMaxCredits,
  parseMiniMaxCredential,
  parseMiniMaxWindows,
  parseMiniMaxResetCardPage,
  usableCachedResetCards,
  usableCachedQuota,
  minimaxCodeRegion,
  classifyBaseURL,
  discoverCandidates,
  topUpUrlFor,
  applyTopUpLinks,
}
