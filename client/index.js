window.__ModuleLoader__.load({
  id: '@local/dsh-api-quota',
  factory: function (require) {
    var module = { exports: {} }
    var exports = module.exports
    var React = require('react')
    var ReactDOM = require('react-dom')
    var h = React.createElement
    var useState = React.useState
    var useEffect = React.useEffect
    var useLayoutEffect = React.useLayoutEffect
    var useRef = React.useRef
    var useCallback = React.useCallback
    var useId = React.useId
    var createPortal = ReactDOM.createPortal

    var API_URL = '/dsh-api-quota/snapshot'
    var LOGIN_START_URL = '/dsh-api-quota/login/start'
    var LOGIN_POLL_URL = '/dsh-api-quota/login/poll'
    var LOGIN_CANCEL_URL = '/dsh-api-quota/login/cancel'
    var LOGIN_SIGNOUT_URL = '/dsh-api-quota/login/signout'

    // -----------------------------------------------------------------------
    // Localization
    // -----------------------------------------------------------------------

    var STR = {
      zh: {
        balance: '余额',
        quota: '额度',
        title: 'API 剩余额度',
        refresh: '刷新余额',
        refreshing: '正在刷新…',
        updated: '更新于 {time}',
        autoRefresh: '每 {minutes} 分钟自动刷新',
        loading: '正在查询余额…',
        loadingHint: '正在连接已配置的模型服务',
        retry: '重试',
        loadFailedTitle: '暂时无法读取额度',
        loadFailedDesc: '无法连接额度服务，请确认插件已启用后重试。',
        staleWarning: '刷新失败，显示的是上次查询结果。',
        noAvailable: '暂无可查询的余额',
        noAvailableDesc: '已配置的模型接口没有可显示的余额信息。',
        active: '当前',
        usage: '用量明细',
        topUp: '去充值',
        toppedUp: '充值余额',
        granted: '赠送余额',
        credits: '累计充值',
        spent: '已使用',
        purchased: '已购积分',
        free: '赠送积分',
        creditUnit: '积分',
        limitsTitle: '用量额度',
        intervalLimit: '5 小时额度',
        weeklyLimit: '周限额',
        windowLimit: '{duration}额度',
        remainingPercent: '{percent}% 剩余',
        resetsAt: '{time} 重置',
        unlimited: '不限量',
        limitsUnavailable: '暂时无法读取用量额度',
        limitsUnavailableDesc: '积分仍可正常显示，请稍后刷新重试。',
        limitsExpiredDesc: '上次读取的额度周期已结束，重新连接 MiniMax Code 后才能更新。',
        limitsNone: '当前套餐不含 5 小时及周用量额度。',
        resetCards: '重置卡',
        resetCardsValue: '{count} 张',
        resetCardsUnavailable: '暂时无法读取重置卡数量',
        lastKnown: '上次',
        staleReadingTitle: '显示的是上次读取结果',
        staleReadingDesc: '授权不可用，无法获取实时数据。上次成功读取于 {time}，余额可能已变化。',
        unableBalance: '暂时无法取得余额',
        invalidKey: '凭证无效或已过期，请检查 API Key。',
        unusableKey: 'API Key 无法使用，请检查配置。',
        rateLimited: '请求过于频繁，请稍后再试。',
        timeout: '请求超时，请稍后重试。',
        network: '网络连接失败，请检查网络。',
        http: '服务返回异常，请稍后重试。',
        invalidResponse: '服务返回了无法识别的额度数据。',
        unavailable: '额度服务暂时不可用，请稍后重试。',
        signedOut: '账户登录状态已失效，请重新登录。',
        reauthRequired: 'MiniMax Code 登录状态不可用，请打开 MiniMax Code 刷新授权后再试。',
        loginTitle: 'MiniMax 登录',
        loginDesc: '桌面端授权不可用时，可以在这里单独授权一次，额度会继续显示。',
        loginActiveDesc: '当前额度通过本插件自己的登录读取。',
        loginStart: '授权登录',
        loginStarting: '正在获取授权码…',
        loginWaiting: '在打开的页面中确认授权，验证码：',
        loginOpenPage: '打开授权页面',
        loginCancel: '取消',
        loginDenied: '授权已被拒绝。',
        loginExpired: '授权码已过期，请重新开始。',
        loginFailed: '登录失败，请稍后重试。',
        loginNoPage: '授权页面地址无效，请重新开始。',
        loginSignedIn: '授权成功，正在刷新额度…',
        loginSigningOut: '正在退出…',
        loginSignOut: '退出此登录',
        accountError: '账户查询失败，请稍后重试。',
        genericError: '查询失败，请稍后重试。',
        insufficient: '可用余额可能不足，请留意账户状态。',
        unsupportedCount: '另有 {count} 个接口不提供余额查询',
        unsupportedLocal: '本地接口，无余额信息',
        unsupportedOther: '该服务未提供余额查询',
        footer: '数据来自各模型服务，余额以服务端为准。',
        accountName: 'DeepSeek 账户',
        apiKeyName: 'DeepSeek API Key',
        currentProvider: '当前使用的模型接口',
        updatedTitle: '数据查询时间',
      },
      en: {
        balance: 'Balance',
        quota: 'Quota',
        title: 'Remaining API quota',
        refresh: 'Refresh balance',
        refreshing: 'Refreshing…',
        updated: 'Updated {time}',
        autoRefresh: 'Auto-refresh every {minutes} min',
        loading: 'Fetching remaining balance…',
        loadingHint: 'Contacting your configured model providers',
        retry: 'Retry',
        loadFailedTitle: 'Balance is unavailable',
        loadFailedDesc: 'Could not reach the quota service. Make sure the plugin is enabled and try again.',
        staleWarning: 'Refresh failed. Showing the last known balance.',
        noAvailable: 'No balance to display',
        noAvailableDesc: 'None of the configured model APIs reports a remaining balance.',
        active: 'Active',
        usage: 'Usage details',
        topUp: 'Top up',
        toppedUp: 'Top-up balance',
        granted: 'Granted credit',
        credits: 'Total credit',
        spent: 'Used',
        purchased: 'Purchased credits',
        free: 'Granted credits',
        creditUnit: 'credits',
        limitsTitle: 'Usage allowance',
        intervalLimit: '5-hour limit',
        weeklyLimit: 'Weekly limit',
        windowLimit: '{duration} limit',
        remainingPercent: '{percent}% left',
        resetsAt: 'Resets {time}',
        unlimited: 'Unlimited',
        limitsUnavailable: 'Usage allowance is unavailable',
        limitsUnavailableDesc: 'Your credits are still shown. Try refreshing again shortly.',
        limitsExpiredDesc: 'The last saved allowance period has ended. Reconnect MiniMax Code to refresh it.',
        limitsNone: 'This plan has no 5-hour or weekly usage allowance.',
        resetCards: 'Reset cards',
        resetCardsValue: '{count} left',
        resetCardsUnavailable: 'Reset-card count is unavailable',
        lastKnown: 'Saved',
        staleReadingTitle: 'Showing the last successful reading',
        staleReadingDesc: 'Sign-in is unavailable, so live data cannot be fetched. Last successful reading: {time}. Balances may have changed.',
        unableBalance: 'Could not get the balance',
        invalidKey: 'The credential is invalid or expired. Check the API key.',
        unusableKey: 'The API key could not be used. Check its configuration.',
        rateLimited: 'Too many requests. Try again shortly.',
        timeout: 'The request timed out. Try again shortly.',
        network: 'Network request failed. Check your connection.',
        http: 'The service returned an unexpected response. Try again shortly.',
        invalidResponse: 'The service returned balance data in an unknown format.',
        unavailable: 'The balance service is temporarily unavailable. Try again shortly.',
        signedOut: 'Your account sign-in is no longer valid. Please sign in again.',
        reauthRequired: 'MiniMax Code sign-in is unavailable. Open MiniMax Code to refresh sign-in, then try again.',
        loginTitle: 'MiniMax sign-in',
        loginDesc: 'When the desktop sign-in is unavailable, authorize once here and quota keeps showing.',
        loginActiveDesc: "Quota is currently read through this plugin's own sign-in.",
        loginStart: 'Authorize',
        loginStarting: 'Requesting a code…',
        loginWaiting: 'Confirm the request on the page you open. Code:',
        loginOpenPage: 'Open the authorization page',
        loginCancel: 'Cancel',
        loginDenied: 'The request was denied.',
        loginExpired: 'The code expired. Start again.',
        loginFailed: 'Sign-in failed. Try again shortly.',
        loginNoPage: 'The authorization page address is invalid. Start again.',
        loginSignedIn: 'Authorized. Refreshing quota…',
        loginSigningOut: 'Signing out…',
        loginSignOut: 'Sign out of this login',
        accountError: 'The account balance could not be retrieved. Try again shortly.',
        genericError: 'Could not fetch the balance. Try again shortly.',
        insufficient: 'Available balance may be insufficient. Check the account status.',
        unsupportedCount: '{count} other APIs have no balance endpoint',
        unsupportedLocal: 'Local endpoint, no balance information',
        unsupportedOther: 'This service does not expose a balance API',
        footer: 'Data comes from each model provider; the provider is authoritative.',
        accountName: 'DeepSeek Account',
        apiKeyName: 'DeepSeek API Key',
        currentProvider: 'The model provider currently in use',
        updatedTitle: 'Time the data was fetched',
      },
    }

    function normalizeLocale(value) {
      return typeof value === 'string' && value.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en'
    }

    function message(locale, key, vars) {
      var dictionary = STR[locale] || STR.en
      var text = dictionary[key] != null ? dictionary[key] : (STR.en[key] != null ? STR.en[key] : key)
      if (!vars) return text
      return text.replace(/\{(\w+)\}/g, function (match, name) {
        return vars[name] != null ? String(vars[name]) : match
      })
    }

    function readLocale(ctx) {
      try {
        var service = ctx.locale
        if (service && typeof service.getLocale === 'function') {
          var active = service.getLocale() && service.getLocale().active
          if (active) return normalizeLocale(active)
        }
      } catch (error) { /* fall through to document language */ }
      var lang = (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang)
        || (typeof navigator !== 'undefined' && navigator.language)
        || 'zh'
      return normalizeLocale(lang)
    }

    function useActiveLocale(ctx) {
      var pair = useState(function () { return readLocale(ctx) })
      var locale = pair[0]
      var setLocale = pair[1]
      useEffect(function () {
        var update = function () { setLocale(readLocale(ctx)) }
        var unsubscribe
        try {
          var service = ctx.locale
          if (service && typeof service.subscribe === 'function') unsubscribe = service.subscribe(update)
        } catch (error) { /* optional service */ }
        var observer
        if (typeof MutationObserver !== 'undefined' && document.documentElement) {
          observer = new MutationObserver(update)
          observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })
        }
        return function () {
          if (typeof unsubscribe === 'function') unsubscribe()
          if (observer) observer.disconnect()
        }
      }, [ctx])
      return locale
    }

    // -----------------------------------------------------------------------
    // Formatting
    // -----------------------------------------------------------------------

    function currencyLocale(locale) {
      return locale === 'zh' ? 'zh-CN' : 'en-US'
    }

    function formatMoney(amount, currency, locale) {
      var numeric = Number(amount)
      if (!Number.isFinite(numeric) || typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) {
        return currency + ' ' + amount
      }
      var raw = String(amount).replace('-', '')
      var fraction = (raw.split('.')[1] || '').replace(/0+$/, '')
      var maximumFractionDigits = Math.min(6, Math.max(2, fraction.length))
      try {
        return new Intl.NumberFormat(currencyLocale(locale), {
          style: 'currency',
          currency: currency,
          minimumFractionDigits: 2,
          maximumFractionDigits: maximumFractionDigits,
        }).format(numeric)
      } catch (error) {
        return currency + ' ' + amount
      }
    }

    // The header pill is a compact summary; the popover and accessible label keep
    // the full server precision. Never round a small positive balance down to 0.
    function formatChipMoney(amount, currency, locale) {
      var numeric = Number(amount)
      if (!Number.isFinite(numeric) || typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) {
        return String(amount)
      }
      try {
        var exact = new Intl.NumberFormat(currencyLocale(locale), {
          style: 'currency', currency: currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
        })
        if (Math.abs(numeric) < 0.01 && numeric !== 0) return '< ' + exact.format(0.01)
        return exact.format(numeric)
      } catch (error) {
        return String(amount)
      }
    }

    function formatCredits(amount, locale, compact) {
      var numeric = Number(amount)
      var unit = message(locale, 'creditUnit')
      if (!Number.isFinite(numeric)) return String(amount) + ' ' + unit
      var fraction = (String(amount).replace('-', '').split('.')[1] || '').replace(/0+$/, '')
      try {
        if (compact && Math.abs(numeric) < 0.01 && numeric !== 0) return '< 0.01 ' + unit
        var formatted = new Intl.NumberFormat(currencyLocale(locale), {
          minimumFractionDigits: 0,
          maximumFractionDigits: compact ? 2 : Math.min(6, fraction.length),
        }).format(numeric)
        return formatted + ' ' + unit
      } catch (error) {
        return String(amount) + ' ' + unit
      }
    }

    function formatBalanceAmount(amount, balance, locale, compact) {
      if (balance && balance.unit === 'credits') return formatCredits(amount, locale, compact)
      var currency = balance && balance.currency
      return compact ? formatChipMoney(amount, currency, locale) : formatMoney(amount, currency, locale)
    }

    function formatTime(timestamp, locale) {
      var date = new Date(timestamp)
      if (!Number.isFinite(date.getTime())) return '—'
      try {
        return new Intl.DateTimeFormat(currencyLocale(locale), {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(date)
      } catch (error) {
        return date.toLocaleString()
      }
    }

    function formatPercent(value, locale) {
      var numeric = Number(value)
      if (!Number.isFinite(numeric)) return '—'
      try {
        return new Intl.NumberFormat(currencyLocale(locale), { maximumFractionDigits: 1 }).format(numeric)
      } catch (error) {
        return String(Math.round(numeric * 10) / 10)
      }
    }

    // The server supplies the window edges, so a plan that changes its short
    // window keeps an accurate label instead of being hard-coded to five hours.
    function windowName(window, locale, t) {
      if (window.id === 'weekly') return t('weeklyLimit')
      var minutes = Math.round((Number(window.resetAt) - Number(window.startAt)) / 60000)
      if (Number.isFinite(minutes) && minutes > 0) return t('windowLimit', { duration: formatWindowDuration(minutes, locale) })
      return t('intervalLimit')
    }

    function formatWindowDuration(minutes, locale) {
      var number = new Intl.NumberFormat(currencyLocale(locale), { maximumFractionDigits: 1 })
      if (minutes >= 1440) {
        var days = number.format(minutes / 1440)
        return locale === 'zh' ? days + ' 天' : days + '-day'
      }
      if (minutes >= 60) {
        var hours = number.format(minutes / 60)
        return locale === 'zh' ? hours + ' 小时' : hours + '-hour'
      }
      var count = number.format(Math.max(1, minutes))
      return locale === 'zh' ? count + ' 分钟' : count + '-minute'
    }

    function displayName(provider, t) {
      if (provider.kind === 'deepseek-account') return t('accountName')
      if (provider.kind === 'deepseek-api-key') return t('apiKeyName')
      if (provider.kind === 'openrouter') return provider.name || 'OpenRouter'
      if (provider.kind === 'moonshot') return provider.name || 'Moonshot / Kimi'
      if (provider.kind === 'siliconflow') return provider.name || 'SiliconFlow'
      if (provider.kind === 'minimax-code') return provider.name || 'MiniMax Code'
      return provider.name || 'Model API'
    }

    function brandOf(kind) {
      if (kind === 'deepseek-account' || kind === 'deepseek-api-key' || kind === 'deepseek-compatible') return 'deepseek'
      if (kind === 'minimax-code') return 'minimax'
      if (kind === 'openrouter' || kind === 'moonshot' || kind === 'siliconflow') return kind
      return 'default'
    }

    function brandGlyph(kind) {
      if (brandOf(kind) === 'deepseek') return 'D'
      if (kind === 'openrouter') return 'O'
      if (kind === 'moonshot') return 'K'
      if (kind === 'siliconflow') return 'S'
      if (kind === 'minimax-code') return 'M'
      return 'API'
    }

    function errorText(code, t) {
      switch (code) {
        case 'unauthorized': return t('invalidKey')
        case 'unusable_key': return t('unusableKey')
        case 'rate_limited': return t('rateLimited')
        case 'timeout': return t('timeout')
        case 'network': return t('network')
        case 'http': return t('http')
        case 'invalid_response': return t('invalidResponse')
        case 'unavailable': return t('unavailable')
        case 'signed_out': return t('signedOut')
        case 'reauth_required': return t('reauthRequired')
        case 'account_error': return t('accountError')
        default: return t('genericError')
      }
    }

    // -----------------------------------------------------------------------
    // The plugin's own MiniMax sign-in (device authorization grant)
    // -----------------------------------------------------------------------

    function postJson(url, body) {
      return fetch(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'x-dsh-api-quota': '1',
        },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify(body || {}),
      }).then(function (response) {
        return response.json().catch(function () { return null }).then(function (payload) {
          if (!response.ok || !payload || payload.ok !== true) {
            var failure = new Error('request_failed')
            failure.code = payload && typeof payload.error === 'string' ? payload.error : 'http_' + response.status
            throw failure
          }
          return payload
        })
      })
    }

    /** Only MiniMax's own https pages may be offered as the place to approve a code. */
    function safeAuthorizeUrl(value) {
      if (typeof value !== 'string' || value === '') return null
      var parsed
      try {
        parsed = new URL(value)
      } catch (error) {
        return null
      }
      if (parsed.protocol !== 'https:') return null
      var host = parsed.hostname.toLowerCase()
      var allowed = ['minimax.cn', 'minimax.io', 'minimaxi.com']
      for (var i = 0; i < allowed.length; i += 1) {
        if (host === allowed[i] || host.slice(-(allowed[i].length + 1)) === '.' + allowed[i]) return parsed.href
      }
      return null
    }

    function loginErrorText(code, t) {
      switch (code) {
        case 'denied': return t('loginDenied')
        case 'expired':
        case 'expired_token': return t('loginExpired')
        case 'timeout': return t('timeout')
        case 'network': return t('network')
        default: return t('loginFailed')
      }
    }

    /** Only http(s) links from the host are ever rendered, never a scheme we did not ask for. */
    function safeLinkUrl(value) {
      if (typeof value !== 'string' || value === '') return null
      var parsed
      try {
        parsed = new URL(value)
      } catch (error) {
        return null
      }
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
      return parsed.href
    }

    /**
     * Starts, polls, cancels and ends this plugin's own MiniMax sign-in. The
     * browser only ever sees the short user code and the page to approve it;
     * the device code, the PKCE verifier and the token stay on the host.
     */
    function MiniMaxLogin(props) {
      var t = props.t
      var region = props.region
      var source = props.source
      var onReload = props.onReload

      var statePair = useState('idle')
      var state = statePair[0]
      var setState = statePair[1]
      var sessionPair = useState(null)
      var session = sessionPair[0]
      var setSession = sessionPair[1]
      var errorPair = useState(null)
      var error = errorPair[0]
      var setError = errorPair[1]
      var attemptPair = useState(0)
      var attempt = attemptPair[0]
      var setAttempt = attemptPair[1]

      var mountedRef = useRef(true)
      var slowRef = useRef(0)
      var reloadRef = useRef(onReload)

      useEffect(function () {
        mountedRef.current = true
        return function () { mountedRef.current = false }
      }, [])

      useEffect(function () { reloadRef.current = onReload })

      var fail = function (code) {
        if (!mountedRef.current) return
        setSession(null)
        setState('failed')
        setError(code)
      }

      var start = function () {
        if (!region) return
        setState('starting')
        setError(null)
        slowRef.current = 0
        postJson(LOGIN_START_URL, { region: region }).then(function (payload) {
          if (!mountedRef.current) return
          var next = payload.session
          if (!next || typeof next.userCode !== 'string' || next.userCode === '') { fail('start_failed'); return }
          setSession(next)
          setAttempt(0)
          setState('awaiting')
        }).catch(function (requestError) {
          fail(requestError && requestError.code ? requestError.code : 'start_failed')
        })
      }

      var cancel = function () {
        // The local state is authoritative; a failed cancel must not block the UI.
        postJson(LOGIN_CANCEL_URL, {}).catch(function () { /* nothing to undo */ })
        setSession(null)
        setState('idle')
        setError(null)
      }

      var signOut = function () {
        setState('signing-out')
        postJson(LOGIN_SIGNOUT_URL, { region: region }).then(function () {
          if (!mountedRef.current) return
          setState('idle')
          if (reloadRef.current) reloadRef.current()
        }).catch(function (requestError) {
          fail(requestError && requestError.code ? requestError.code : 'signout_failed')
        })
      }

      useEffect(function () {
        if (state !== 'awaiting' || !session) return undefined
        var cancelled = false
        var seconds = Math.max(2, Number(session.intervalSec) || 3) + slowRef.current
        var timer = setTimeout(function () {
          if (cancelled) return
          if (Number(session.expiresAtMs) > 0 && Number(session.expiresAtMs) <= Date.now()) { fail('expired'); return }
          postJson(LOGIN_POLL_URL, {}).then(function (payload) {
            if (cancelled || !mountedRef.current) return
            var next = payload.state
            if (next === 'pending') { setAttempt(attempt + 1); return }
            if (next === 'slow-down') { slowRef.current += 5; setAttempt(attempt + 1); return }
            if (next === 'signed-in') {
              setSession(null)
              setState('signed-in')
              if (reloadRef.current) reloadRef.current()
              return
            }
            fail(next === 'denied' || next === 'expired' ? next : 'poll_failed')
          }).catch(function () {
            if (cancelled) return
            // A transport hiccup is not a denied sign-in: keep waiting, just slower.
            slowRef.current += 5
            setAttempt(attempt + 1)
          })
        }, seconds * 1000)
        return function () { cancelled = true; clearTimeout(timer) }
      }, [state, session, attempt])

      if (state === 'awaiting' && session) {
        var authorizeUrl = safeAuthorizeUrl(session.verificationUriComplete) || safeAuthorizeUrl(session.verificationUri)
        return h('div', { className: 'q-login' },
          h('div', { className: 'q-login-title' }, t('loginTitle')),
          h('div', { className: 'q-login-desc' }, t('loginWaiting')),
          h('div', { className: 'q-login-code', role: 'status' }, session.userCode),
          h('div', { className: 'q-login-actions' },
            authorizeUrl && h('a', {
              className: 'q-link q-link-primary', href: authorizeUrl, target: '_blank', rel: 'noreferrer noopener',
            }, t('loginOpenPage'), h(ArrowIcon)),
            h('button', { type: 'button', className: 'q-retry', onClick: cancel }, t('loginCancel'))),
          !authorizeUrl && h('div', { className: 'q-login-error', role: 'status' }, t('loginNoPage')))
      }

      if (state === 'starting' || state === 'signing-out') {
        return h('div', { className: 'q-login' },
          h('div', { className: 'q-login-title' }, t('loginTitle')),
          h('div', { className: 'q-login-desc', role: 'status' },
            t(state === 'starting' ? 'loginStarting' : 'loginSigningOut')))
      }

      if (state === 'signed-in') {
        return h('div', { className: 'q-login' },
          h('div', { className: 'q-login-desc', role: 'status' }, t('loginSignedIn')))
      }

      return h('div', { className: 'q-login' },
        h('div', { className: 'q-login-title' }, t('loginTitle')),
        h('div', { className: 'q-login-desc' }, t(source === 'plugin' ? 'loginActiveDesc' : 'loginDesc')),
        state === 'failed' && error && h('div', { className: 'q-login-error', role: 'status' }, loginErrorText(error, t)),
        h('div', { className: 'q-login-actions' },
          h('button', { type: 'button', className: 'q-retry', onClick: start }, t('loginStart')),
          source === 'plugin' && h('button', { type: 'button', className: 'q-retry', onClick: signOut }, t('loginSignOut'))))
    }

    function summaryOf(snapshot) {
      var providers = snapshot && Array.isArray(snapshot.providers) ? snapshot.providers : []
      var ready = providers.filter(function (provider) {
        return provider.status === 'ready' && Array.isArray(provider.balances) && provider.balances.length > 0
      })
      var primary = null
      for (var i = 0; i < ready.length; i += 1) {
        if (ready[i].active) { primary = ready[i]; break }
      }
      if (!primary) primary = ready[0] || null
      var balance = null
      if (primary) {
        for (var j = 0; j < primary.balances.length; j += 1) {
          if (primary.balances[j].currency === 'CNY') { balance = primary.balances[j]; break }
        }
        if (!balance) balance = primary.balances[0]
      }
      return { primary: primary, balance: balance, readyCount: ready.length }
    }

    // -----------------------------------------------------------------------
    // Icons
    // -----------------------------------------------------------------------

    function WalletIcon() {
      return h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        h('path', {
          d: 'M4.5 8.2A3.2 3.2 0 0 1 7.7 5h8.6a3.2 3.2 0 0 1 3.2 3.2v7.6a3.2 3.2 0 0 1-3.2 3.2H7.7a3.2 3.2 0 0 1-3.2-3.2V8.2Z',
          stroke: 'currentColor', strokeWidth: 1.7,
        }),
        h('path', { d: 'M4.8 9.6h14.4', stroke: 'currentColor', strokeWidth: 1.7 }),
        h('path', { d: 'M15.4 14.2h1.5', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' }))
    }

    function RefreshIcon(props) {
      return h('svg', {
        width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true',
        className: props && props.spinning ? 'q-spin' : undefined,
      },
        h('path', {
          d: 'M19.2 8.6A8 8 0 1 0 20 14', stroke: 'currentColor', strokeWidth: 1.7,
          strokeLinecap: 'round', strokeLinejoin: 'round',
        }),
        h('path', {
          d: 'M19.7 4.5v4.3h-4.3', stroke: 'currentColor', strokeWidth: 1.7,
          strokeLinecap: 'round', strokeLinejoin: 'round',
        }))
    }

    function ArrowIcon() {
      return h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
        h('path', {
          d: 'M5 11 11 5M6 5h5v5', stroke: 'currentColor', strokeWidth: 1.5,
          strokeLinecap: 'round', strokeLinejoin: 'round',
        }))
    }

    function AlertIcon() {
      return h('svg', { width: 17, height: 17, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true' },
        h('circle', { cx: 10, cy: 10, r: 7.4, stroke: 'currentColor', strokeWidth: 1.6 }),
        h('path', { d: 'M10 6.2v4.5', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' }),
        h('circle', { cx: 10, cy: 13.7, r: 1, fill: 'currentColor' }))
    }

    // -----------------------------------------------------------------------
    // Popover content pieces
    // -----------------------------------------------------------------------

    function QuotaWindows(props) {
      var quota = props.quota
      var t = props.t
      var locale = props.locale
      if (!quota || typeof quota !== 'object') return null

      if (quota.state === 'none') {
        return h('div', { className: 'q-limits' },
          h('div', { className: 'q-limits-title' }, t('limitsTitle')),
          h('div', { className: 'q-limits-note' }, t('limitsNone')))
      }

      var windows = quota.state === 'ok' && Array.isArray(quota.windows) ? quota.windows : []
      if (windows.length === 0) {
        var unavailableDesc = quota.error && quota.error.code === 'expired'
          ? 'limitsExpiredDesc' : 'limitsUnavailableDesc'
        return h('div', { className: 'q-limits' },
          h('div', { className: 'q-limits-title' }, t('limitsTitle')),
          h('div', { className: 'q-limits-unavailable', role: 'status' },
            h('div', { className: 'q-limits-unavailable-title' }, t('limitsUnavailable')),
            h('div', { className: 'q-limits-note' }, t(unavailableDesc))))
      }

      return h('div', { className: 'q-limits' },
        h('div', { className: 'q-limits-title' }, t('limitsTitle')),
        windows.map(function (window, index) {
          var name = windowName(window, locale, t)
          if (window.unlimited) {
            return h('div', { className: 'q-limit', key: window.id || index, 'data-unlimited': 'true' },
              h('div', { className: 'q-limit-head' },
                h('span', { className: 'q-limit-name' }, name),
                h('span', { className: 'q-limit-value' }, t('unlimited'))))
          }
          var percent = Number(window.remainingPercent)
          if (!Number.isFinite(percent)) return null
          var clamped = Math.max(0, Math.min(100, percent))
          var level = clamped <= 10 ? 'critical' : (clamped <= 25 ? 'warn' : 'normal')
          var percentText = formatPercent(clamped, locale)
          var valueText = t('remainingPercent', { percent: percentText })
          var resetText = t('resetsAt', { time: formatTime(window.resetAt, locale) })
          return h('div', { className: 'q-limit', key: window.id || index, 'data-level': level },
            h('div', { className: 'q-limit-head' },
              h('span', { className: 'q-limit-name' }, name),
              h('span', { className: 'q-limit-value' }, valueText)),
            h('div', {
              className: 'q-limit-track', role: 'progressbar', 'aria-label': name,
              'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': clamped,
              'aria-valuetext': valueText + ' · ' + resetText,
            }, h('span', { className: 'q-limit-fill', style: { width: clamped + '%' } })),
            h('div', { className: 'q-limit-reset' }, resetText))
        }))
    }

    function ResetCards(props) {
      var resetCards = props.resetCards
      var t = props.t
      if (!resetCards || typeof resetCards !== 'object') return null
      var count = Number(resetCards.remaining)
      var known = resetCards.state === 'ok' && Number.isInteger(count) && count >= 0
      return h('div', { className: 'q-reset-cards' },
        h('span', { className: 'q-reset-cards-label' }, t('resetCards')),
        known
          ? h('span', {
              className: 'q-reset-cards-value',
              'data-empty': count === 0 ? 'true' : 'false',
            }, t('resetCardsValue', { count: count }))
          : h('span', { className: 'q-reset-cards-unavailable', role: 'status' }, t('resetCardsUnavailable')))
    }

    /**
     * The provider's own pages: usage details and, for every supported
     * provider, the place to top up. Shown on a card whose balance could not
     * be read too, because an exhausted account is a common reason for that.
     */
    function ProviderLinks(props) {
      var t = props.t
      var links = props.links && typeof props.links === 'object' ? props.links : {}
      var usageUrl = safeLinkUrl(links.usageUrl)
      var topUpUrl = safeLinkUrl(links.topUpUrl)
      if (!usageUrl && !topUpUrl) return null
      return h('div', { className: 'q-links' },
        usageUrl && h('a', {
          className: 'q-link', href: usageUrl, title: usageUrl,
          target: '_blank', rel: 'noreferrer noopener',
        }, t('usage'), h(ArrowIcon)),
        topUpUrl && h('a', {
          className: 'q-link q-link-primary', href: topUpUrl, title: topUpUrl,
          target: '_blank', rel: 'noreferrer noopener',
        }, t('topUp'), h(ArrowIcon)))
    }

    function FragmentList(props) {
      var t = props.t
      var provider = props.provider
      var locale = props.locale
      if (provider.status !== 'ready') {
        return h(React.Fragment, null,
          h('div', { className: 'q-error', role: 'status' },
            h('span', { className: 'q-error-icon' }, h(AlertIcon)),
            h('div', { className: 'q-error-copy' },
              h('div', { className: 'q-error-title' }, t('unableBalance')),
              h('div', { className: 'q-error-detail' }, errorText(provider.error && provider.error.code, t)))),
          h(ProviderLinks, { links: provider.links, t: t }))
      }

      var balances = Array.isArray(provider.balances) ? provider.balances : []
      return h(React.Fragment, null,
        provider.stale && h('div', { className: 'q-warning q-cached-warning', role: 'status' },
          h('span', { className: 'q-warning-icon' }, h(AlertIcon)),
          h('div', { className: 'q-warning-copy' },
            h('div', { className: 'q-warning-title' }, t('staleReadingTitle')),
            h('div', { className: 'q-warning-detail' },
              t('staleReadingDesc', { time: formatTime(provider.updatedAt, locale) })))),
        balances.map(function (balance, index) {
          var parts = balance.parts && typeof balance.parts === 'object' ? balance.parts : {}
          var partKeys = ['toppedUp', 'granted', 'credits', 'spent', 'purchased', 'free'].filter(function (key) {
            return parts[key] != null && parts[key] !== ''
          })
          var unitKey = balance.unit || balance.currency || 'balance'
          return h('div', { className: 'q-wallet', key: unitKey + '-' + index },
            h('div', { className: 'q-wallet-amount' }, formatBalanceAmount(balance.total, balance, locale, false)),
            partKeys.length > 0 && h('div', { className: 'q-parts' },
              partKeys.map(function (key) {
                return h('span', { className: 'q-part', key: key },
                  h('span', { className: 'q-part-label' }, t(key)),
                  h('span', { className: 'q-part-value' }, formatBalanceAmount(parts[key], balance, locale, false)))
              })))
        }),
        h(QuotaWindows, { quota: provider.quota, t: t, locale: locale }),
        h(ResetCards, { resetCards: provider.resetCards, t: t }),
        provider.flags && provider.flags.insufficient && h('div', { className: 'q-warning' },
          h('span', { className: 'q-warning-dot', 'aria-hidden': 'true' }),
          h('span', null, t('insufficient'))),
        h(ProviderLinks, { links: provider.links, t: t }))
    }

    function ProviderCard(props) {
      var provider = props.provider
      var t = props.t
      var locale = props.locale
      var brand = brandOf(provider.kind)
      var auth = provider.auth && typeof provider.auth === 'object' ? provider.auth : null
      // Stay quiet while the desktop app's own sign-in is working; offer this
      // plugin's sign-in only when it is needed or already in use.
      var showLogin = Boolean(auth && auth.signIn && typeof auth.region === 'string'
        && (auth.source !== 'desktop' || provider.status !== 'ready'))
      return h('section', {
        className: 'q-card', 'data-status': provider.status, 'data-brand': brand,
        'aria-label': displayName(provider, t),
      },
        h('div', { className: 'q-card-head' },
          h('span', { className: 'q-logo', 'data-brand': brand, 'aria-hidden': 'true' }, brandGlyph(provider.kind)),
          h('div', { className: 'q-card-title' },
            h('div', { className: 'q-name-row' },
              h('span', { className: 'q-name' }, displayName(provider, t)),
              provider.active && h('span', { className: 'q-active', title: t('currentProvider') }, t('active'))))),
        h('div', { className: 'q-card-body' }, h(FragmentList, { provider: provider, t: t, locale: locale })),
        showLogin && h(MiniMaxLogin, {
          region: auth.region, source: auth.source, t: t, onReload: props.onReload,
        }))
    }

    function Unsupported(props) {
      var t = props.t
      var items = props.items || []
      if (items.length === 0) return null
      return h('details', { className: 'q-unsupported' },
        h('summary', { className: 'q-unsupported-summary' },
          h('span', null, t('unsupportedCount', { count: items.length })),
          h('span', { className: 'q-chevron', 'aria-hidden': 'true' }, '›')),
        h('div', { className: 'q-unsupported-list' },
          items.map(function (item) {
            return h('div', { className: 'q-unsupported-row', key: item.id },
              h('span', { className: 'q-unsupported-name' }, item.name),
              h('span', { className: 'q-unsupported-reason' }, item.reason === 'local' ? t('unsupportedLocal') : t('unsupportedOther')))
          })))
    }

    // -----------------------------------------------------------------------
    // Main chip
    // -----------------------------------------------------------------------

    function QuotaChip(props) {
      var ctx = props.ctx
      var locale = useActiveLocale(ctx)
      var t = function (key, vars) { return message(locale, key, vars) }

      var snapshotPair = useState(null)
      var snapshot = snapshotPair[0]
      var setSnapshot = snapshotPair[1]
      var refreshingPair = useState(false)
      var refreshing = refreshingPair[0]
      var setRefreshing = refreshingPair[1]
      var loadFailedPair = useState(false)
      var loadFailed = loadFailedPair[0]
      var setLoadFailed = loadFailedPair[1]
      var initialErrorPair = useState(false)
      var initialError = initialErrorPair[0]
      var setInitialError = initialErrorPair[1]
      var openPair = useState(false)
      var open = openPair[0]
      var setOpen = openPair[1]
      var menuPositionPair = useState(null)
      var menuPosition = menuPositionPair[0]
      var setMenuPosition = menuPositionPair[1]

      var mountedRef = useRef(true)
      var inFlightRef = useRef(null)
      var snapshotRef = useRef(null)
      var rootRef = useRef(null)
      var triggerRef = useRef(null)
      var menuRef = useRef(null)

      useEffect(function () {
        mountedRef.current = true
        return function () { mountedRef.current = false }
      }, [])

      useEffect(function () { snapshotRef.current = snapshot }, [snapshot])

      // The header is rendered in a transformed layout, so CSS anchor positioning is
      // unreliable here. Measure the trigger and pin the portal in viewport pixels.
      var updateMenuPosition = useCallback(function () {
        var trigger = triggerRef.current
        if (!trigger || typeof window === 'undefined') return
        var rect = trigger.getBoundingClientRect()
        var margin = 12
        var gap = 8
        var width = Math.min(388, window.innerWidth - margin * 2)
        var right = Math.max(margin, Math.min(window.innerWidth - rect.right, window.innerWidth - width - margin))
        var top = Math.max(margin, rect.bottom + gap)
        setMenuPosition({
          top: Math.round(top) + 'px',
          right: Math.round(right) + 'px',
          maxHeight: Math.max(160, Math.floor(window.innerHeight - top - margin)) + 'px',
        })
      }, [])

      useLayoutEffect(function () {
        if (!open) return undefined
        updateMenuPosition()
        // The menu is portaled to document.body, so move focus into it explicitly.
        // Otherwise Tab would continue through the rest of the Host UI first.
        if (menuRef.current && !menuRef.current.contains(document.activeElement)) {
          menuRef.current.focus({ preventScroll: true })
        }
        window.addEventListener('resize', updateMenuPosition)
        window.addEventListener('scroll', updateMenuPosition, true)
        return function () {
          window.removeEventListener('resize', updateMenuPosition)
          window.removeEventListener('scroll', updateMenuPosition, true)
        }
      }, [open, updateMenuPosition])

      var load = useCallback(function (force) {
        if (inFlightRef.current) return inFlightRef.current
        if (force) setRefreshing(true)
        var task = fetch(API_URL + (force ? '?refresh=1' : ''), {
          method: 'GET',
          headers: { accept: 'application/json' },
          credentials: 'same-origin',
          cache: 'no-store',
        }).then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status)
          return response.json()
        }).then(function (payload) {
          if (!payload || payload.ok !== true || !Array.isArray(payload.providers)) throw new Error('invalid snapshot')
          if (!mountedRef.current) return
          setSnapshot(payload)
          setInitialError(false)
          setLoadFailed(false)
        }).catch(function () {
          if (!mountedRef.current) return
          setLoadFailed(true)
          if (!snapshotRef.current) setInitialError(true)
        }).finally(function () {
          inFlightRef.current = null
          if (mountedRef.current && force) setRefreshing(false)
        })
        inFlightRef.current = task
        return task
      }, [])

      useEffect(function () { void load(false) }, [load])

      var refreshSeconds = snapshot && snapshot.config && Number(snapshot.config.refreshIntervalSeconds) > 0
        ? Number(snapshot.config.refreshIntervalSeconds)
        : 60
      useEffect(function () {
        var timer = setInterval(function () {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
          void load(false)
        }, Math.max(30, refreshSeconds) * 1000)
        return function () { clearInterval(timer) }
      }, [load, refreshSeconds])

      useEffect(function () {
        var onVisibility = function () {
          if (document.visibilityState === 'visible') void load(false)
        }
        document.addEventListener('visibilitychange', onVisibility)
        return function () { document.removeEventListener('visibilitychange', onVisibility) }
      }, [load])

      useEffect(function () {
        if (!open) return undefined
        var onPointerDown = function (event) {
          var target = event.target
          if (rootRef.current && rootRef.current.contains(target)) return
          if (menuRef.current && menuRef.current.contains(target)) return
          setOpen(false)
        }
        var onKeyDown = function (event) {
          if (event.key === 'Escape') {
            event.preventDefault()
            setOpen(false)
            if (triggerRef.current) triggerRef.current.focus()
            return
          }
          if (event.key !== 'Tab') return
          var menu = menuRef.current
          if (!menu) return
          var focusable = menu.querySelectorAll(
            'button:not([disabled]), a[href], summary, [tabindex]:not([tabindex="-1"])'
          )
          if (focusable.length === 0) {
            event.preventDefault()
            menu.focus({ preventScroll: true })
            return
          }
          var first = focusable[0]
          var last = focusable[focusable.length - 1]
          var active = document.activeElement
          var inside = menu.contains(active)
          if (event.shiftKey) {
            if (!inside || active === menu || active === first) {
              event.preventDefault()
              last.focus()
            }
          } else if (!inside || active === last) {
            event.preventDefault()
            first.focus()
          }
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown)
        return function () {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown)
        }
      }, [open])

      var safeId = useId().replace(/[^\w-]/g, '')
      var menuId = 'dsh-api-quota-menu-' + safeId
      var menuStyle = menuPosition || { top: '0px', right: '0px', visibility: 'hidden' }

      var summary = summaryOf(snapshot)
      var primary = summary.primary
      var balance = summary.balance

      // Hide the chip entirely before the first answer when there is no provider to talk about.
      if (!snapshot) {
        if (!initialError) return null
        var errorMenu = open ? createPortal(h('div', {
          ref: menuRef, id: menuId, className: 'q-menu', role: 'dialog', 'aria-label': t('title'), tabIndex: -1,
          'data-dsh-api-quota-menu': '', style: menuStyle,
        },
          h('div', { className: 'q-head' },
            h('div', null,
              h('div', { className: 'q-title' }, t('title')),
              h('div', { className: 'q-sub' }, t('loadFailedTitle'))),
            h('button', {
              type: 'button', className: 'q-refresh', 'aria-label': refreshing ? t('refreshing') : t('refresh'),
              'aria-busy': refreshing, title: refreshing ? t('refreshing') : t('refresh'),
              disabled: refreshing, onClick: function () { void load(true) },
            }, h(RefreshIcon, { spinning: refreshing }))),
          h('div', { className: 'q-body' },
            h('div', { className: 'q-empty' },
              h('span', { className: 'q-empty-icon' }, h(AlertIcon)),
              h('div', { className: 'q-empty-title' }, t('loadFailedTitle')),
              h('div', { className: 'q-empty-desc' }, t('loadFailedDesc')),
              h('button', {
                type: 'button', className: 'q-retry', onClick: function () { void load(true) },
              }, refreshing ? t('refreshing') : t('retry')))),
          h('div', { className: 'q-foot' }, t('footer'))), document.body) : null
        return h('div', { className: 'q-root', ref: rootRef },
          h('button', {
            ref: triggerRef, type: 'button', className: 'q-trigger', 'data-tone': 'error',
            'aria-haspopup': 'dialog', 'aria-expanded': open, 'aria-controls': menuId,
            'aria-label': t('balance') + ' —', title: t('title'), onClick: function () { setOpen(!open) },
          }, h(WalletIcon),
            h('span', { className: 'q-chip-label' }, t('balance')),
            h('span', { className: 'q-amount' }, '—')),
          errorMenu)
      }

      var hasAnything = snapshot.providers.length > 0 || snapshot.unsupported.length > 0
      if (!hasAnything && !initialError) return null

      var tone = balance ? 'ok' : (snapshot.providers.length > 0 ? 'error' : 'muted')
      if (balance) {
        var numericTotal = Number(balance.total)
        if (Number.isFinite(numericTotal) && numericTotal <= 0) tone = 'warn'
      }
      if (primary && primary.flags && primary.flags.insufficient) tone = 'warn'
      if (primary && primary.stale) tone = 'warn'

      var chipLabel
      var chipAmount = null
      if (balance) {
        chipLabel = primary && primary.stale ? t('lastKnown') : t('balance')
        chipAmount = formatBalanceAmount(balance.total, balance, locale, true)
      } else if (snapshot.providers.length > 0) {
        chipLabel = t('balance')
        chipAmount = '—'
      } else {
        chipLabel = t('quota')
      }
      var chipTitle = balance && primary
        ? t('title') + ' · ' + displayName(primary, t) + ': ' + formatBalanceAmount(balance.total, balance, locale, false)
        : t('title')
      if (primary && primary.stale) chipTitle += ' · ' + t('staleReadingTitle')

      var lastUpdated = snapshot.generatedAt
      var minutes = Math.max(1, Math.round((snapshot.config && Number(snapshot.config.refreshIntervalSeconds) || 300) / 60))

      var body
      if (initialError && !snapshot) {
        body = h('div', { className: 'q-empty' }, t('loadFailedTitle'))
      } else if (snapshot.providers.length === 0) {
        body = h('div', { className: 'q-empty' },
          h('div', { className: 'q-empty-title' }, t('noAvailable')),
          h('div', { className: 'q-empty-desc' }, t('noAvailableDesc')))
      } else {
        body = h(React.Fragment, null,
          loadFailed && h('div', { className: 'q-stale', role: 'status' }, h(AlertIcon), h('span', null, t('staleWarning'))),
          snapshot.providers.map(function (provider) {
            return h(ProviderCard, {
              key: provider.id, provider: provider, t: t, locale: locale,
              onReload: function () { void load(true) },
            })
          }))
      }

      var menu = open ? createPortal(h('div', {
        ref: menuRef, id: menuId, className: 'q-menu', role: 'dialog', 'aria-label': t('title'), tabIndex: -1,
        'data-dsh-api-quota-menu': '', style: menuStyle,
      },
        h('div', { className: 'q-head' },
          h('div', { className: 'q-head-copy' },
            h('div', { className: 'q-title' }, t('title')),
            h('div', { className: 'q-sub' },
              h('span', { title: t('updatedTitle') }, t('updated', { time: formatTime(lastUpdated, locale) })),
              h('span', { className: 'q-sub-dot', 'aria-hidden': 'true' }, '·'),
              h('span', null, t('autoRefresh', { minutes: minutes })))),
          h('button', {
            type: 'button', className: 'q-refresh', 'aria-label': refreshing ? t('refreshing') : t('refresh'),
            'aria-busy': refreshing, title: refreshing ? t('refreshing') : t('refresh'),
            disabled: refreshing, onClick: function () { void load(true) },
          }, h(RefreshIcon, { spinning: refreshing }))),
        h('div', { className: 'q-body' },
          body,
          h(Unsupported, { items: snapshot.unsupported, t: t })),
        h('div', { className: 'q-foot' }, t('footer'))), document.body) : null

      return h('div', { className: 'q-root', ref: rootRef },
        h('button', {
          ref: triggerRef, type: 'button', className: 'q-trigger', 'data-tone': tone,
          'aria-haspopup': 'dialog', 'aria-expanded': open, 'aria-controls': menuId,
          'aria-label': chipTitle, title: chipTitle,
          onClick: function () {
            if (!open) {
              updateMenuPosition()
              if (snapshotRef.current) void load(false)
            }
            setOpen(!open)
          },
          },
          h(WalletIcon),
          h('span', { className: 'q-chip-label' }, chipLabel),
          chipAmount && h('span', { className: 'q-amount' }, chipAmount),
          summary.readyCount > 1 && h('span', { className: 'q-more', 'aria-hidden': 'true' }, '+' + (summary.readyCount - 1))),
        menu)
    }

    // -----------------------------------------------------------------------
    // Styles
    // -----------------------------------------------------------------------

    var CSS = `
.q-root { position: relative; display: inline-flex; align-items: center; }
.q-trigger {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  height: 28px; padding: 0 10px 0 8px; box-sizing: border-box;
  border: 1px solid rgba(128, 128, 128, .22);
  border-color: var(--dsw-alias-border-l2, rgba(128, 128, 128, .22));
  border-radius: 999px; outline: none; cursor: pointer; white-space: nowrap;
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-primary, #f4f5f6);
  font: inherit; font-size: 12px; font-weight: 500; line-height: 1;
  font-variant-numeric: tabular-nums;
  transition: background-color .15s ease, color .15s ease, border-color .15s ease;
}
.q-trigger:hover, .q-trigger[aria-expanded="true"] {
  color: var(--dsw-alias-label-primary, #f4f5f6);
  background: var(--dsw-alias-bg-layer-3, #353638);
  border-color: var(--dsw-alias-border-l1, rgba(128, 128, 128, .28));
}
.q-trigger:focus-visible { box-shadow: 0 0 0 2px var(--dsw-alias-focus-stroke, #4d8dff); }
.q-trigger svg { flex: none; }
.q-trigger[data-tone="ok"] > svg { color: var(--dsw-alias-state-success-primary, #18a675); }
.q-trigger[data-tone="warn"] > svg { color: var(--dsw-alias-state-warn-primary, #d99a17); }
.q-trigger[data-tone="error"] > svg { color: var(--dsw-alias-state-error-primary, #e24a4a); }
.q-trigger[data-tone="muted"] > svg { color: var(--dsw-alias-label-tertiary, #8a8f94); }
.q-trigger[data-tone="warn"] .q-amount { color: var(--dsw-alias-state-warn-primary, #b97a05); }
.q-trigger[data-tone="error"] .q-amount { color: var(--dsw-alias-label-secondary, #61666b); }
.q-chip-label { letter-spacing: .01em; color: var(--dsw-alias-label-secondary, #c0c3c6); }
.q-amount { font-weight: 650; color: var(--dsw-alias-label-primary, #f4f5f6); letter-spacing: .005em; }
.q-more {
  display: inline-flex; align-items: center; justify-content: center; height: 17px; min-width: 20px;
  padding: 0 5px; margin-left: 1px; box-sizing: border-box; border-radius: 999px;
  background: rgba(128, 128, 128, .18); color: var(--dsw-alias-label-primary, #f4f5f6);
  font-size: 10.5px; font-weight: 650; line-height: 1;
}
@media (max-width: 900px) { .q-trigger .q-chip-label { display: none; } }
@media (max-width: 600px) { .q-trigger { padding: 0 8px; gap: 5px; font-size: 11px; } }

.q-menu {
  position: fixed;
  z-index: 100; box-sizing: border-box; display: flex; flex-direction: column; outline: none;
  width: 388px; max-width: calc(100vw - 24px); max-height: min(640px, calc(100vh - 120px));
  overflow: hidden; border-radius: 18px;
  background: var(--dsw-specific-menu, #26272b);
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(1.4));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(1.4));
  color: var(--dsw-alias-label-primary, #f4f5f6);
  border: 1px solid var(--dsw-alias-border-l1, rgba(255, 255, 255, .10));
  box-shadow: var(--dsw-elevation-prominent, 0 18px 52px rgba(0, 0, 0, .34), 0 2px 10px rgba(0, 0, 0, .18));
  font-family: inherit; font-size: 13px; line-height: 1.45;
  transform-origin: top right; animation: q-menu-in .16s cubic-bezier(.2, .8, .2, 1);
}
@keyframes q-menu-in { from { opacity: 0; transform: translateY(-5px) scale(.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
.q-head {
  flex: none; display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
  padding: 15px 13px 11px 18px;
}
.q-head-copy { min-width: 0; }
.q-title { font-size: 14px; font-weight: 650; letter-spacing: .01em; color: var(--dsw-alias-label-primary, #f4f5f6); }
.q-sub {
  display: flex; flex-wrap: wrap; align-items: center; gap: 3px 5px;
  margin-top: 3px; font-size: 11.5px; color: var(--dsw-alias-label-tertiary, #969ba1);
  font-variant-numeric: tabular-nums;
}
.q-sub-dot { opacity: .65; }
.q-refresh {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; padding: 0; border: 0; border-radius: 999px; outline: none;
  background: transparent; color: var(--dsw-alias-label-tertiary, #969ba1); cursor: pointer;
  transition: background-color .15s ease, color .15s ease;
}
.q-refresh:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, .16)); color: var(--dsw-alias-label-primary, #f4f5f6); }
.q-refresh:focus-visible { box-shadow: 0 0 0 2px var(--dsw-alias-focus-stroke, #4d8dff); }
.q-refresh:disabled { cursor: default; opacity: .7; }
.q-spin { animation: q-spin .85s linear infinite; }
@keyframes q-spin { to { transform: rotate(360deg); } }
.q-body {
  flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain;
  display: flex; flex-direction: column; gap: 8px; padding: 0 9px 9px;
  scrollbar-width: thin; scrollbar-color: var(--dsw-alias-scrollbar-bg-l2, rgba(128, 128, 128, .35)) transparent;
}
.q-body::-webkit-scrollbar { width: 6px; }
.q-body::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--dsw-alias-scrollbar-bg-l2, rgba(128, 128, 128, .35)); }
.q-card {
  flex: none; box-sizing: border-box; padding: 12px 12px 12px; border-radius: 14px;
  background: rgba(128, 128, 128, .07);
  background: color-mix(in srgb, var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, .10)) 62%, transparent);
  border: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, .16));
}
.q-card[data-status="failed"] { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #e24a4a) 26%, transparent); }
.q-card-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
.q-logo {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 26px; height: 26px; border-radius: 8px; color: white;
  font-family: ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif;
  font-size: 12px; font-weight: 750; line-height: 1; letter-spacing: -.02em;
  box-shadow: inset 0 0 0 .5px rgba(255, 255, 255, .18);
}
.q-logo[data-brand="deepseek"] { background: linear-gradient(140deg, #4e8dff 0%, #2d5bff 55%, #2343cc 100%); }
.q-logo[data-brand="openrouter"] { background: linear-gradient(140deg, #6a6fed 0%, #4348b8 100%); font-size: 13px; }
.q-logo[data-brand="moonshot"] { background: linear-gradient(140deg, #393c45 0%, #14151a 100%); font-size: 13px; }
.q-logo[data-brand="siliconflow"] { background: linear-gradient(140deg, #12b9a3 0%, #0a8d8d 100%); font-size: 13px; }
.q-logo[data-brand="minimax"] { background: linear-gradient(140deg, #7c6cff 0%, #5b46e8 55%, #432dbb 100%); font-size: 13px; }
.q-logo[data-brand="default"] { background: linear-gradient(140deg, #7d8da4 0%, #566784 100%); font-size: 8px; letter-spacing: .02em; }
.q-card-title { min-width: 0; flex: 1; }
.q-name-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }
.q-name { font-size: 13px; font-weight: 600; color: var(--dsw-alias-label-primary, #f4f5f6); line-height: 20px; overflow-wrap: anywhere; }
.q-active {
  display: inline-flex; align-items: center; height: 18px; padding: 0 7px; border-radius: 999px;
  font-size: 11px; font-weight: 600; line-height: 1; letter-spacing: .02em;
  color: var(--dsw-alias-label-primary, #f4f5f6);
  background: rgba(48, 185, 141, .22);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #30b98d) 24%, transparent);
}
.q-card-body { margin-top: 8px; }
.q-wallet + .q-wallet { margin-top: 11px; padding-top: 11px; border-top: 1px dashed var(--dsw-alias-border-l1, rgba(128, 128, 128, .20)); }
.q-wallet-amount {
  font-size: 25px; font-weight: 650; line-height: 1.15; letter-spacing: -.025em;
  color: var(--dsw-alias-label-primary, #f4f5f6); font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.q-parts { display: flex; flex-wrap: wrap; gap: 5px 6px; margin-top: 7px; }
.q-part {
  display: inline-flex; align-items: center; gap: 4px; height: 22px; padding: 0 7px; box-sizing: border-box;
  border-radius: 7px; background: rgba(128, 128, 128, .11);
  font-size: 11px; line-height: 1; color: var(--dsw-alias-label-tertiary, #969ba1);
  font-variant-numeric: tabular-nums; white-space: nowrap;
}
.q-part-label { color: var(--dsw-alias-label-tertiary, #969ba1); }
.q-part-value { color: var(--dsw-alias-label-secondary, #c0c3c6); font-weight: 550; }
.q-limits { margin-top: 11px; padding-top: 10px; border-top: 1px dashed var(--dsw-alias-border-l1, rgba(128, 128, 128, .20)); }
.q-limits-title { font-size: 11px; font-weight: 600; line-height: 1.3; letter-spacing: .04em; color: var(--dsw-alias-label-tertiary, #969ba1); }
.q-limit { margin-top: 8px; }
.q-limit-head { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 2px 10px; }
.q-limit-name { font-size: 12px; font-weight: 550; line-height: 1.4; color: var(--dsw-alias-label-secondary, #c0c3c6); }
.q-limit-value { font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--dsw-alias-label-primary, #f4f5f6); font-variant-numeric: tabular-nums; white-space: nowrap; }
.q-limit-track { height: 5px; margin-top: 5px; border-radius: 999px; overflow: hidden; background: rgba(128, 128, 128, .18); }
.q-limit-fill { display: block; height: 100%; border-radius: inherit; background: var(--dsw-alias-state-success-primary, #30b98d); transition: width .2s ease; }
.q-limit[data-level="warn"] .q-limit-fill { background: var(--dsw-alias-state-warn-primary, #d99a17); }
.q-limit[data-level="critical"] .q-limit-fill { background: var(--dsw-alias-state-error-primary, #e24a4a); }
.q-limit[data-unlimited="true"] { margin-top: 5px; }
.q-limit[data-unlimited="true"] .q-limit-value { color: var(--dsw-alias-state-success-primary, #30b98d); }
.q-limit-reset { margin-top: 4px; font-size: 10.5px; line-height: 1.35; color: var(--dsw-alias-label-tertiary, #969ba1); font-variant-numeric: tabular-nums; }
.q-limits-note { margin-top: 5px; font-size: 11.5px; line-height: 1.45; color: var(--dsw-alias-label-tertiary, #969ba1); }
.q-limits-unavailable-title { margin-top: 4px; font-size: 12px; font-weight: 550; line-height: 1.4; color: var(--dsw-alias-label-secondary, #c0c3c6); }
.q-reset-cards {
  display: flex; align-items: baseline; justify-content: space-between; gap: 12px;
  margin-top: 10px; padding-top: 9px; border-top: 1px dashed var(--dsw-alias-border-l1, rgba(128, 128, 128, .20));
}
.q-reset-cards-label { font-size: 12px; font-weight: 550; line-height: 1.4; color: var(--dsw-alias-label-secondary, #c0c3c6); }
.q-reset-cards-value {
  font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--dsw-alias-label-primary, #f4f5f6);
  font-variant-numeric: tabular-nums; white-space: nowrap;
}
.q-reset-cards-value[data-empty="true"] { font-weight: 550; color: var(--dsw-alias-label-tertiary, #969ba1); }
.q-reset-cards-unavailable { font-size: 11.5px; line-height: 1.45; color: var(--dsw-alias-label-tertiary, #969ba1); text-align: right; }
.q-warning {
  display: flex; align-items: flex-start; gap: 7px; margin-top: 9px; padding: 8px 9px; border-radius: 9px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d99a17) 12%, transparent);
  color: var(--dsw-alias-label-secondary, #d4d6d8); font-size: 11.5px; line-height: 1.45;
}
.q-warning-dot { flex: none; width: 6px; height: 6px; margin-top: 4px; border-radius: 50%; background: var(--dsw-alias-state-warn-primary, #d99a17); }
.q-cached-warning { margin: 0 0 10px; }
.q-warning-icon { flex: none; display: inline-flex; margin-top: 1px; color: var(--dsw-alias-state-warn-primary, #d99a17); }
.q-warning-copy { min-width: 0; }
.q-warning-title { font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--dsw-alias-label-primary, #f4f5f6); }
.q-warning-detail { margin-top: 2px; color: var(--dsw-alias-label-tertiary, #969ba1); }
.q-links { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 10px; }
.q-link {
  display: inline-flex; align-items: center; gap: 4px; height: 30px; padding: 0 10px; box-sizing: border-box;
  border-radius: 8px; text-decoration: none; font-size: 11.5px; font-weight: 550; line-height: 1;
  color: var(--dsw-alias-label-secondary, #c0c3c6); background: rgba(128, 128, 128, .10);
  transition: background-color .15s ease, color .15s ease;
}
.q-link:hover { color: var(--dsw-alias-label-primary, #f4f5f6); background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, .18)); }
.q-link:focus-visible { outline: 2px solid var(--dsw-alias-focus-stroke, #4d8dff); outline-offset: 1px; }
.q-link-primary { color: var(--dsw-alias-label-brand, #779bff); }
.q-error { display: flex; align-items: flex-start; gap: 8px; margin-top: 9px; padding: 9px 10px; border-radius: 9px; background: rgba(128, 128, 128, .09); }
.q-error-icon { flex: none; display: inline-flex; margin-top: 1px; color: var(--dsw-alias-state-error-primary, #e24a4a); }
.q-error-copy { min-width: 0; }
.q-error-title { font-size: 12px; font-weight: 600; color: var(--dsw-alias-label-primary, #f4f5f6); }
.q-error-detail { margin-top: 2px; font-size: 11.5px; line-height: 1.45; color: var(--dsw-alias-label-tertiary, #969ba1); }
.q-stale {
  flex: none; display: flex; align-items: flex-start; gap: 7px; padding: 8px 10px; border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d99a17) 12%, transparent);
  color: var(--dsw-alias-label-secondary, #c0c3c6); font-size: 11.5px; line-height: 1.45;
}
.q-stale svg { flex: none; margin-top: 1px; color: var(--dsw-alias-state-warn-primary, #d99a17); }
.q-empty { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 24px 18px 22px; gap: 4px; }
.q-empty-icon { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; margin-bottom: 5px; border-radius: 12px; background: rgba(128, 128, 128, .11); color: var(--dsw-alias-label-tertiary, #969ba1); }
.q-empty-title { font-size: 13px; font-weight: 600; color: var(--dsw-alias-label-primary, #f4f5f6); }
.q-empty-desc { max-width: 280px; font-size: 11.5px; line-height: 1.5; color: var(--dsw-alias-label-tertiary, #969ba1); }
.q-retry {
  margin-top: 9px; height: 28px; padding: 0 14px; border: 0; border-radius: 8px; cursor: pointer;
  font: inherit; font-size: 12px; font-weight: 550; line-height: 1;
  color: var(--dsw-alias-label-primary, #f4f5f6); background: rgba(128, 128, 128, .16);
}
.q-retry:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, .24)); }
.q-retry:focus-visible { outline: 2px solid var(--dsw-alias-focus-stroke, #4d8dff); outline-offset: 1px; }
.q-login { margin-top: 10px; padding-top: 9px; border-top: 1px dashed var(--dsw-alias-border-l1, rgba(128, 128, 128, .20)); }
.q-login-title { font-size: 12px; font-weight: 550; line-height: 1.4; color: var(--dsw-alias-label-secondary, #c0c3c6); }
.q-login-desc { margin-top: 3px; font-size: 11.5px; line-height: 1.45; color: var(--dsw-alias-label-tertiary, #969ba1); }
.q-login-code {
  margin-top: 6px; font-size: 17px; font-weight: 650; line-height: 1.3; letter-spacing: .14em;
  color: var(--dsw-alias-label-primary, #f4f5f6); font-variant-numeric: tabular-nums; overflow-wrap: anywhere;
}
.q-login-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; }
.q-login-actions .q-retry { margin-top: 0; }
.q-login-error { margin-top: 5px; font-size: 11.5px; line-height: 1.45; color: var(--dsw-alias-state-error-primary, #e24a4a); }
.q-unsupported { flex: none; border-radius: 12px; border: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, .13)); }
.q-unsupported-summary {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; cursor: pointer;
  padding: 8px 11px; border-radius: 12px; font-size: 11.5px; color: var(--dsw-alias-label-tertiary, #969ba1);
  list-style: none; user-select: none;
}
.q-unsupported-summary::-webkit-details-marker { display: none; }
.q-unsupported-summary:hover { color: var(--dsw-alias-label-secondary, #c0c3c6); background: rgba(128, 128, 128, .06); }
.q-unsupported-summary:focus-visible { outline: 2px solid var(--dsw-alias-focus-stroke, #4d8dff); outline-offset: 1px; }
.q-chevron { flex: none; font-size: 17px; line-height: 1; transition: transform .15s ease; opacity: .7; }
.q-unsupported[open] .q-chevron { transform: rotate(90deg); }
.q-unsupported-list { display: flex; flex-direction: column; gap: 7px; padding: 1px 11px 10px; }
.q-unsupported-row { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 1px 10px; }
.q-unsupported-name { font-size: 11.5px; font-weight: 550; color: var(--dsw-alias-label-secondary, #c0c3c6); overflow-wrap: anywhere; }
.q-unsupported-reason { font-size: 11px; color: var(--dsw-alias-label-tertiary, #969ba1); }
.q-foot {
  flex: none; padding: 9px 18px 11px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, .13));
  font-size: 11px; line-height: 1.45; color: var(--dsw-alias-label-tertiary, #969ba1);
}
@media (prefers-reduced-motion: reduce) {
  .q-menu { animation: none; }
  .q-trigger, .q-refresh, .q-link, .q-chevron { transition: none; }
  .q-spin { animation-duration: 1.8s; }
}
`

    function ensureStyles() {
      if (typeof document === 'undefined') return
      var existing = document.querySelector('style[data-dsh-api-quota]')
      if (existing) {
        // Client hot reload keeps the document (and previous style node) alive.
        // Refresh it too, otherwise newly added classes ship without their CSS.
        if (existing.textContent !== CSS) existing.textContent = CSS
        return
      }
      var style = document.createElement('style')
      style.setAttribute('data-dsh-api-quota', '')
      style.textContent = CSS
      document.head.appendChild(style)
    }

    function apply(ctx) {
      ensureStyles()
      ctx.slots.inject('conversation.session.header.utilities', function () {
        ctx.slots.register(
          { name: 'conversation.session.header.utilities', id: 'dsh-api-quota', order: -5 },
          function () { return h(QuotaChip, { ctx: ctx }) },
        )
      })
    }

    exports.inject = ['slots', 'locale']
    exports.apply = apply
    return module.exports
  },
})
