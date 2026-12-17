// End-to-end check of this plugin's own MiniMax sign-in, for a person who
// approves the code in a browser. Writes the credential to an isolated file
// (never the real store), prints no token, and only reports what the official
// endpoints answer.
//
// Usage: node test/verify-device-login.mjs [region]
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createPendingLogin, readStoredCredential } from '../host/login.js'

const region = process.argv[2] || 'cn'
const hosts = {
  cn: { auth: 'https://account.minimax.cn', code: 'https://agent.minimax.cn' },
  io: { auth: 'https://account.minimax.io', code: 'https://agent.minimax.io' },
  com: { auth: 'https://account.minimaxi.com', code: 'https://agent.minimaxi.com' },
}
const host = hosts[region]
if (!host) throw new Error(`unsupported region: ${region}`)

const dir = await mkdtemp(join(tmpdir(), 'dsh-api-quota-verify-'))
process.env.DSH_API_QUOTA_LOGIN_FILE = join(dir, 'minimax-login.json')

const pending = createPendingLogin()
const session = await pending.start(region, { timeoutMs: 20000 })
console.log('APPROVE_URL', session.verificationUriComplete ?? session.verificationUri)
console.log('USER_CODE', session.userCode)
console.log('EXPIRES_IN_SEC', Math.round((session.expiresAtMs - Date.now()) / 1000))

const deadline = Date.now() + 330_000
let result = { state: 'expired' }
while (Date.now() < deadline) {
  result = await pending.poll({ timeoutMs: 20000 })
  if (result.state !== 'pending' && result.state !== 'slow-down') break
  await new Promise(resolve => setTimeout(resolve, 3000))
}
console.log('LOGIN_STATE', result.state)
if (result.state !== 'signed-in') process.exit(result.state === 'expired' ? 2 : 3)

const stored = await readStoredCredential(region)
console.log('STORED', JSON.stringify({
  hasAccessToken: Boolean(stored?.accessToken),
  hasRefreshToken: Boolean(stored?.refreshToken),
  expiresInSec: stored?.expiresAtMs ? Math.round((stored.expiresAtMs - Date.now()) / 1000) : null,
  scopes: stored?.scopes,
  audience: stored?.audience,
}))

async function probe(label, url, init) {
  try {
    const response = await fetch(url, init)
    const text = await response.text()
    let data
    try { data = JSON.parse(text) } catch { data = null }
    const code = data?.base_resp?.status_code ?? data?.code ?? null
    const summary = data?.op_credit_summary ?? data?.data?.op_credit_summary ?? null
    console.log(label, JSON.stringify({
      status: response.status,
      code,
      message: typeof data?.base_resp?.status_msg === 'string' ? data.base_resp.status_msg.slice(0, 80) : undefined,
      totalRemaining: summary?.total_remaining_amount ?? null,
      hasPlanKey: typeof data?.api_key === 'string' && data.api_key !== '',
      bodyShape: data ? Object.keys(data).slice(0, 8) : text.slice(0, 80),
    }))
  } catch (error) {
    console.log(label, 'ERROR', error?.name ?? 'Error')
  }
}

const bearer = { authorization: `Bearer ${stored.accessToken}` }

await probe('MEMBERSHIP', `${host.code}/matrix/api/v1/commerce/get_membership_info`, {
  method: 'POST',
  headers: { ...bearer, 'content-type': 'application/json' },
  body: '{}',
  redirect: 'error',
})

await probe('PLAN_CREDIT', 'https://www.minimaxi.com/backend/account/token_plan_credit?business=Agent&device_platform=desktop', {
  headers: bearer,
  redirect: 'error',
})

await probe('RESET_CARDS', 'https://www.minimaxi.com/backend/account/reset_card/list?page=1&size=20', {
  headers: bearer,
  redirect: 'error',
})
