# API 剩余额度 · DSH 插件

在 DeepSeek Harness 会话标题栏显示已接入模型 API 的剩余余额或积分。点开额度胶囊即可查看各服务商明细、余额构成、MiniMax Code 的剩余重置卡数量、5 小时额度与周限额、查询错误，以及官方的用量和充值入口。

![会话标题栏额度胶囊与账户明细](docs/preview.png)

> 上图为加入“重置卡”一行之前的实际 DSH 窗口截图（深色主题），用于展示整体样式；余额会在模型调用后变化。

## 功能

- **标题栏常驻额度**：优先显示当前默认模型所属服务商的余额；默认服务商暂时不可查询时显示下一位可用的服务商，并用 `+N` 标记还有多个可用服务商。
- **服务商明细**：点击胶囊打开面板，每个服务商独立展示可用余额、充值/赠送金额、更新时间、当前使用标记与查询状态。一个服务商失败不会影响其他卡片。
- **金额保持精度**：服务端余额与积分以十进制字符串传递，使用十进制整数运算计算合计和差额，不经过浮点运算。标题栏胶囊使用两位小数的紧凑摘要，详情面板、工具提示与无障碍标签最多展示六位小数；小于 ¥0.01 / $0.01 的正余额显示为 `< ¥0.01`，不会误显示为零。MiniMax Code 的积分使用 `1,234 积分` / `1,234 credits` 的本位表示，不套用货币符号。
- **套餐用量窗口**：MiniMax Code 卡片在积分下方展示 5 小时额度与周限额：剩余百分比、重置时间，以及按剩余比例绘制的进度条；无障碍接口同时提供当前百分比与完整说明。优先读取新版剩余百分比字段，兼容旧版已用百分比字段；不限量窗口会明确标注，不会画成 0%。若上游只返回积分而未返回可用的窗口数据，积分仍正常展示，额度区域单独说明暂不可用。
- **剩余重置卡**：MiniMax Code 卡片在额度窗口下方单独显示“重置卡”及剩余张数（例如“0 张”）。只统计有效期晚于当前时间、且具有有效卡片 ID 的卡；卡 ID、外部单号等可用于消耗额度的信息不进入快照或缓存。重置卡查询独立于积分和额度窗口：其接口失败时只在这一行说明数量暂时不可用，积分与额度仍照常展示。授权失效后的“上次”快照也会按当前时间重新筛选，已经过期的卡不会被算进剩余数量。
- **及时更新**：服务端缓存默认 120 秒，并合并并发请求；客户端默认每 5 分钟轮询，切回页面时再次检查，也可以点击刷新按钮绕过缓存立即查询。刷新失败时保留上次结果并明确提示数据已过期。
- **每张卡片都有官方充值入口**：所有已支持的服务商卡片都带一个“去充值”链接，直接打开该服务商自己的官方计费/套餐页面，不经过任何中转页。地址由 Host 按服务商种类给出，MiniMax Code、Moonshot/Kimi 与 SiliconFlow 会按已配置的 `baseURL` 区域选择对应站点（例如 `api.moonshot.ai` → `platform.kimi.ai`）。余额查询失败的卡片同样显示这个入口，因为额度用尽正是查询失败的常见原因；没有官方充值页的服务（例如本地模型）不会出现该链接，插件不会猜测地址。链接只接受 `http:` / `https:`，鼠标悬停即可看到目标地址。
- **授权失效仍可回看上次结果**：MiniMax Code 成功读取后，插件只把公开的积分、用量窗口和读取时间保存在本机。之后若桌面登录缺失、过期、正在刷新或被上游拒绝，卡片继续显示这份最后成功读取的数据：标题栏改为琥珀色“上次”，卡片内明确提示数据读取时间与余额可能已变化，已重置的额度周期不会继续显示为有效。从未成功读取过、或没有可用缓存时仍显示重新授权提示；缓存不是实时查询，也不会延后令牌过期时间。
- **插件自己的 MiniMax 登录**：桌面端授权不可用时，卡片下方会多出一个“MiniMax 登录”区域，可以在这里用 MiniMax 官方的设备授权流程单独授权一次，额度随即恢复为实时查询。授权页面只接受 MiniMax 自己的 `https` 域名；验证码、设备码和令牌都留在 Host，浏览器只拿到验证码与授权页面地址。登录后的额度来自本插件自己的令牌，与桌面应用互不影响；卡片上随时可以“退出此登录”。
- **诚实展示不可查询的服务**：本地服务或没有开放余额接口的服务会列在可展开的“不提供余额查询”区域，不会伪造估算值。已支持但凭证失效的服务会单独显示卡片与可操作的错误说明。
- **中英双语、深浅主题与键盘访问**：跟随 DSH 当前语言与主题变量；窄窗口下优先隐藏文字标签，仍保留钱包图标和金额。可从标题栏用键盘打开面板，焦点自动进入面板并在其中循环，按 Esc 关闭后回到触发按钮。
- **凭证不离开 Host**：API Key、MiniMax Code 桌面 OAuth 凭证、本插件自己的登录令牌和授权头只在服务端读取并用于向模型服务查询；浏览器只收到公开的余额快照。插件不记录、不返回任何密钥，也不会刷新、轮换或写入 MiniMax Code 桌面应用的凭证。

## 支持的服务商

| 服务商 | DSH 中的识别方式 | 查询接口 | 展示的余额 |
| --- | --- | --- | --- |
| DeepSeek 账户 | DSH 内置的 `deepseekAccount` 服务 | 账户余额服务 | 充值余额 + 赠送余额，按币种合计，附官方用量/充值入口 |
| DeepSeek API Key | `DEEPSEEK_API_KEY` 或 DSH 的 DeepSeek API Key 凭证提供者 | `GET /user/balance` | `total_balance`，并拆分充值余额与赠送余额 |
| OpenRouter | 自定义 pi-ai 服务商的 `baseURL` 为 openrouter.ai | `GET /api/v1/credits` | 累计充值 − 已使用（USD） |
| Moonshot / Kimi | `baseURL` 为 moonshot.cn / moonshot.ai | `GET /v1/users/me/balance` | `available_balance`，拆分现金余额与代金券余额 |
| SiliconFlow | `baseURL` 为 siliconflow.cn / siliconflow.com | `GET /v1/user/info` | `totalBalance`，拆分充值余额与赠送余额 |
| MiniMax Code | `baseURL` 的官方主机为 `agent.minimax.cn` / `agent.minimax.io` / `agent.minimaxi.com` | `POST /matrix/api/v1/commerce/get_membership_info`（积分会员摘要）；`GET /backend/account/token_plan/credit` → `GET /v1/token_plan/remains`（套餐窗口，旧版回退已用百分比接口）；`GET /backend/account/reset_card/list`（重置卡列表） | `op_credit_summary.total_remaining_amount`，拆分已购积分与赠送积分；5 小时额度与周限额的剩余百分比和重置时间；有效期内、未过期的重置卡数量；兼容积分旧字段 |
| DeepSeek（兼容配置） | 自定义 pi-ai 服务商的 `baseURL` 为 api.deepseek.com | `GET /user/balance` | 同 DeepSeek API Key |

各卡片“去充值”指向的官方页面：

| 服务商 | 充值入口 |
| --- | --- |
| DeepSeek 账户 / API Key / 兼容配置 | `https://platform.deepseek.com/top_up` |
| OpenRouter | `https://openrouter.ai/settings/credits` |
| Moonshot / Kimi（`moonshot.cn`） | `https://platform.kimi.com/console/account` |
| Moonshot / Kimi（`moonshot.ai`） | `https://platform.kimi.ai/console/account` |
| SiliconFlow（`siliconflow.cn`） | `https://cloud.siliconflow.cn/expensebill` |
| SiliconFlow（`siliconflow.com`） | `https://cloud.siliconflow.com/expensebill` |
| MiniMax Code（`agent.minimax.cn`） | `https://platform.minimax.cn/console/plan` |
| MiniMax Code（`agent.minimax.io`） | `https://platform.minimax.io/console/plan` |
| MiniMax Code（`agent.minimaxi.com`） | `https://platform.minimax.cn/console/plan`（国际站把套餐页放在 cn 主机） |

DeepSeek 账户卡片若已由 `deepseekAccount` 服务提供了自己的充值链接，则以服务提供的链接为准，插件不会覆盖。

自定义服务商会从 DSH 的设置描述中自动发现（包括 `llm-pi-ai.providers`、`llm-pi-ai-*` 和服务商配置行）。只有 `baseURL` 直接指向官方域名，并且配置了可解析的 `apiKeyEnv` 凭证（MiniMax Code 使用其桌面应用的 OAuth 凭证）时，插件才会查询余额接口；通过反向代理或中转站接入同款模型时不会被误判为官方服务，会显示为“不提供余额查询”。

MiniMax Code 的适配只读 `%USERPROFILE%\.minimax\auth\prod\<region>\mcode-public\auth.json`（可用 `MINIMAX_DATA_DIR` 或 `MAVIS_DATA_DIR` 覆盖数据根目录）和同目录可选的 `auth-state.json`。它只接受状态为 `authenticated`、存储类型为 `file` 且与 OAuth 记录代次（generation）一致的未过期凭证。查询不会刷新令牌。凭证缺失、过期、正在刷新或已被上游拒绝时，若本机有上次成功读取的公开快照，卡片会显示该快照并标明“上次”；否则提示打开 MiniMax Code 刷新授权。下一次轮询或手动刷新仍会重新读取授权，成功后自动恢复为实时结果。

**本插件自己的登录（设备授权流程）**：桌面凭证不可用时，Host 会改用本插件自己保存的 MiniMax 登录。它使用 MiniMax 公开客户端 `mcode-public` 的 OAuth 2.0 设备授权（RFC 8628）：Host 带 PKCE（S256）向 `https://account.minimax.cn`（或 `.io` / `.com`，按服务商区域）请求设备码，把用户码和授权页面地址交给浏览器；你在官方页面确认后，Host 轮询换取令牌。令牌与刷新令牌只写入 `%USERPROFILE%\.dsh\storages\dsh-api-quota\minimax-login.json`（权限 `0600`，可用 `DSH_API_QUOTA_LOGIN_FILE` 指向隔离文件），过期前 60 秒自动续期，并发请求只会触发一次续期。整个流程不读取、不复制、不改写桌面应用的任何授权文件，也不会让桌面应用的令牌失效；若上游拒绝了仍然有效的桌面令牌，Host 会改用这份自己的登录继续查询。

窗口余额来自 MiniMax 官方的套餐额度接口：Host 先用同一份桌面 OAuth 凭证请求 `https://www.minimaxi.com/backend/account/token_plan_credit?business=Agent&device_platform=desktop` 读取套餐查询 Key，再用该 Key 请求 `https://www.minimaxi.com/v1/token_plan/remains`。查询 Key 只存在于这一次 Host 调用内，不会返回浏览器、写入磁盘或日志。若新版接口未返回 Key 或请求失败，Host 会用同一份 OAuth 凭证回退到旧版 `https://www.minimaxi.com/backend/account/token_plan/remains_percent?business=Agent&device_platform=desktop`，并用其中的已用百分比字段换算出剩余百分比。上游明确表示套餐不含用量窗口时显示“当前套餐不含”；其余额度查询错误只影响额度区域，不会把已有积分判为失败。

重置卡数量来自同一官方主机上的 `GET https://www.minimaxi.com/backend/account/reset_card/list?page=N&size=20`，使用桌面 OAuth 凭证而不是套餐查询 Key。Host 最多读取 5 页，只把有效期内尚未过期的卡数量返回浏览器；上游以 `total: 0` 表示没有卡时允许省略 `cards` 字段。积分、套餐窗口和重置卡三个接口独立容错，插件不会估算或把查询失败的张数当作 0。

其他已配置的云服务或本地模型（例如本地 Strata、Ollama 等）如果没有对应的公开余额接口，会出现在“另有 N 个接口不提供余额查询”中并说明原因。它们仍然可以正常通过 DSH 调用。例如本地 Strata 属于此类；仅用本机 Ollama / vLLM 提供的模型服务没有统一的账户余额可查。

## 安装与使用

本插件是一个 DSH 本地 bundle（`@local/dsh-api-quota`），直接从源码目录安装：没有构建步骤，也没有第三方依赖，Host 与 Client 入口都由 DSH 自己加载。

1. 克隆或下载本仓库到本地。
2. 在 DSH 的插件页面点击“添加插件”（英文界面为 **Plugins** → **Add plugin**），选择克隆下来的 `dsh-api-quota` 目录；也可以让 Agent 调用 `plugin_manager` 的 `install_bundle`，`target` 填该目录的绝对路径。
3. 启用后无需重启 DSH。在会话标题栏右上角看到钱包图标和余额即表示生效。

本地目录安装会把 profile 指向这个检出目录，而不是复制一份，所以修改源码后不需要重新安装：在 **插件** 列表里把该插件重新启用一次即可重新加载，Host 改动立即生效，Client 改动通过热重载进入已打开的页面；改了 `cordis.patch.yml` 里的配置后同样重新启用一次。如果你是把目录复制进 profile 的 `node_modules/@local/dsh-api-quota`（而不是让 DSH 链接目录），修改后需要先把文件同步过去再重新启用。

运行测试需要 Node.js 22 或更高版本（`npm test`，以及 `npm run check` 做语法检查；本机在 Node 24 上验证通过）；插件本身由 DSH 自带的运行时加载，不需要本机安装 Node。

打开面板后：

1. 看大号数字即可知道当前服务商还能用多少；小字拆分为充值余额、赠送余额、已购积分/赠送积分，或累计充值/已使用。
2. “当前”标记跟随 DSH 的默认模型服务商。MiniMax Code 卡片会列出剩余重置卡张数；该行显示“暂时无法读取重置卡数量”时，只表示这一个列表查询失败，不代表你有 0 张卡。
3. 点击右上角圆形箭头强制刷新全部服务商；失败的卡片会显示对应错误，不会估算余额。MiniMax Code 被上游拒绝授权但存在上次成功快照时，会退而显示带有读取时间的“上次”结果，不会把它当作实时余额。
4. 点击“用量明细”“去充值”打开服务商提供的官方页面；每个已支持的服务商都有“去充值”，余额读取失败的卡片也有。
5. 点击“另有 N 个接口不提供余额查询”查看服务商名称与原因。

首次加载成功前不会占据标题栏位置；如果首次查询就失败，会显示红色钱包胶囊，点开可以重试。

## 配置

配置位于本 bundle 的 `cordis.patch.yml` 中，可调整以下三个值：

```yaml
cacheTtlSeconds: 120        # 服务端快照缓存；10–3600 秒
refreshIntervalSeconds: 300 # 客户端自动刷新；30–3600 秒
requestTimeoutMs: 15000     # 单次服务端上游请求超时；1000–60000 毫秒
```

非法或缺失值会回退到默认值，越界值会被限制在允许范围内。`cacheTtlSeconds` 与 `refreshIntervalSeconds` 是独立的：服务端不会在两次请求之间偷偷发起查询；自动轮询由已打开的插件界面驱动。手动刷新会绕过服务端缓存，但会复用正在进行中的同一轮查询。

不需要也不应该在插件配置里填写 API Key。插件复用 DSH 已经配置的账户登录、凭证提供者和自定义服务商 `apiKeyEnv` 引用；MiniMax Code 的授权要么来自桌面应用，要么来自上面描述的本插件登录，两种都不需要写进配置。

## 隐私与安全

- 查询都在 DSH Host 内部完成；浏览器端只调用同源、经过 DSH 常规鉴权的 `/dsh-api-quota/snapshot`，并且只接受 `GET`。
- 登录相关的四个接口 `/dsh-api-quota/login/{start,poll,cancel,signout}` 只接受 `POST`，并且要求自定义头 `x-dsh-api-quota: 1` 且请求来源为同源（依据 `Sec-Fetch-Site` 与 `Origin`），请求体上限 4096 字节。响应只包含验证码、授权页面地址、状态和简短提示，不含设备码、PKCE 校验器、访问令牌或刷新令牌。
- Host 对上游的请求使用 `GET`（仅 MiniMax Code 的会员摘要接口使用带空 JSON 请求体的 `POST`），禁用重定向、设置超时；401/403、429、网络错误和响应格式错误被映射为简短错误码，不透传上游响应体或请求头。
- 快照只含服务商名称、归一化金额、时间、状态、重置卡有效期（不含卡片 ID）与经过清理的官方链接；快照和错误日志均不含密钥、Authorization 头或凭证引用值。
- 余额字段必须通过十进制格式校验；账户接口的余额明细和赠送明细按币种分别合计。链接仅接受 `http:` / `https:`。
- 服务端缓存不包含凭证，也不包含 MiniMax 的临时套餐查询 Key。每次真正查询时重新从 DSH 凭证服务或只读的桌面登录文件取得凭证，临时套餐 Key 仅在单次请求内使用；不在磁盘或日志中缓存它们。
- MiniMax Code 的最后成功公开快照保存于 `%USERPROFILE%\.dsh\storages\dsh-api-quota\last-known.json`（可用 `DSH_API_QUOTA_STATE_FILE` 指向隔离文件）。文件只含服务商名称、积分及拆分、用量窗口、读取时间、状态与官方链接等公开字段；重置卡部分只保存有效期时间列表（或清理后的不可用错误码），不保存卡片 ID、外部单号、OAuth 令牌、临时套餐 Key、请求头或原始响应。损坏或缺失的缓存会被当作没有缓存；写入失败也不会影响实时查询。删除该文件等同于清除“上次”结果。
- 本插件自己的 MiniMax 登录保存于 `%USERPROFILE%\.dsh\storages\dsh-api-quota\minimax-login.json`，与桌面应用的授权文件完全无关。文件按区域分别保存访问令牌、刷新令牌、过期时间与授权范围，以 `0600` 权限写入；删除某个区域后，若没有其他区域则整个文件被移除。退出登录只删除这份文件里对应区域的内容。

## 已知边界

- 余额是否可查取决于服务商是否提供并开放对应接口，以及当前凭证类型是否被支持。API Key 的 token 套餐余量不等同于现金余额；插件只展示上述已实现接口返回的余额。
- MiniMax Code 展示的是会员积分余额、套餐用量窗口与重置卡数量，不是现金余额，也不能凭积分或百分比推算剩余现金。没有官方免授权的实时余额接口：授权不可用时能显示的是本机最后一次成功读取的数据，而非新查询出的余额；余额可能已消费、额度周期可能已重置或过期、已保存的重置卡可能已被使用或过期。最后成功数据会一直保留到下一次成功查询；其中已过重置时间的额度窗口会被隐藏，全部过期时额度区域会说明周期已结束；重置卡按有效期重新计数，已过期的不会计入。首次使用、清除缓存或缓存损坏而从未成功读取时，仍需授权。桌面应用的 OAuth 登录只由 MiniMax Code 自己续期；若本机登录已过期、被吊销、正在刷新或被上游拒绝，既可以在 MiniMax Code 中完成登录或刷新授权，也可以直接用卡片上的“MiniMax 登录”单独授权一次，两种方式都会在下一次轮询或手动刷新时生效。本插件自己的登录同样会过期，刷新令牌失效时需要重新授权一次。套餐额度接口并非与会员积分同一条响应；若账号套餐或服务端版本不返回窗口字段，插件会明确展示“暂时无法读取用量额度”而不会用 0% 填充；重置卡列表接口失败时会明确说明数量暂不可用，而不会用 0 张填充。
- 目前内置的自动适配只覆盖上表官方域名。没有“任意 URL + JSONPath”式的手动接口模板；未知或本地接口会明确列为不可查询。
- 只查询服务商官方余额，不统计 DSH 本地会话的用量或费用；实际可用额度以服务端为准。
- DeepSeek 账户请求携带的客户端版本标识为 `0.3.0-rc.3`（与编写时的 DSH 运行时一致）。DSH 或账户服务升级使该协议变化时，需要更新此标识。

## 实现与验证

```
dsh-api-quota/
├── package.json          # DSH bundle 与 Web 客户端元数据
├── cordis.patch.yml      # 插件启用行和默认配置
├── icon.svg              # 插件图标
├── LICENSE               # MIT
├── .gitignore
├── .github/workflows/test.yml  # 语法检查与单元测试（Node 22 / 24）
├── locale/
│   ├── zh.json           # 插件列表标题与简介
│   └── en.json
├── host/
│   ├── index.js          # 鉴权路由 /dsh-api-quota/snapshot 与 /login/*
│   ├── login.js          # 本插件自己的 MiniMax 设备授权登录（PKCE、令牌存储与续期）
│   └── quota.js          # 发现、适配器、十进制运算、缓存
├── client/
│   └── index.js          # 标题栏胶囊与详情面板（手写 DSH 模块，无需构建）
├── test/
│   ├── login.test.js     # 登录流程与令牌存储的单元测试
│   ├── routes.test.js    # 路由鉴权、同源校验与不泄露令牌的测试
│   ├── links.test.js     # 官方充值入口的地址选择与附加规则测试
│   └── verify-device-login.mjs  # 可选：真实账号端到端验证（凭据写入隔离临时文件）
├── docs/preview.png      # 实际界面截图
└── README.md
```

- Host 是纯 ESM JavaScript；Client 是使用 `window.__ModuleLoader__.load` 签名的单文件模块，直接使用宿主提供的 `react` 与 `react-dom`，仅额外消耗 DSH 已提供的槽位与主题/语言能力。
- `node --check` 已覆盖 Host 与 Client 源文件；Host 的十进制运算、账户钱包合计、DeepSeek 响应解析、域名分类、配置发现、缓存、强制刷新、错误映射及请求头脱敏均通过模拟服务自测。MiniMax Code 模拟测试覆盖积分摘要与旧字段回退、精确小数、凭证状态/代次/过期校验、只读行为、`POST` 空 JSON 请求、Bearer 头脱敏与 401 → `reauth_required` 的错误映射；套餐窗口测试覆盖新版剩余百分比、旧版已用百分比换算、不限量与非法响应、主接口请求链、临时 Key 不落快照，以及主接口不可用时回退旧版、额度接口失败时仍保留积分。最后成功快照测试覆盖跨服务实例的授权失效回退、保留原读取时间并标记 `stale`、额度周期过期裁剪、不落盘凭证、损坏缓存安全失败。重置卡测试覆盖 `total: 0` 时省略 `cards`、只计未过期且有效的卡、最多 5 页与分页终止、只返回并缓存有效期而不泄露卡片 ID 或外部单号、按有效期裁剪上次快照，以及仅重置卡查询失败时积分和额度窗口保持可用。
- 已用更新后的已安装 Host 模块读取真实 MiniMax Code 授权并查询官方接口：当前返回可用积分、5 小时与周窗口、以及 `remaining: 0`（官方响应为 `total: 0`，不含 `cards`）；写出的公开缓存中也只有重置卡有效期列表。另以隔离的空白凭据目录加载真实缓存，确认授权不可用时的“上次”结果保留剩余重置卡数量并按当前时间筛选。此轮没有改动真实授权，也没有把尚未独立截图的重置卡行声称为真实界面截图。
- 已在运行中的 DSH 0.3.0-rc.3 实机验证：插件列表可见并启用；会话标题栏显示真实余额与 `+1` 多服务商摘要；点开详情能看到 DeepSeek 账户的精确余额、充值/赠送明细，以及 MiniMax Code 的真实会员积分、已购/赠送积分、5 小时额度与周限额的剩余百分比、重置时间和两条可见的进度条。点击刷新后更新时间更新为 16:14，DeepSeek 账户余额随之变化，MiniMax Code 的积分和额度保持正常显示；本地 Strata 仍明确列为不可查询。此前的键盘 Tab/Shift+Tab 焦点循环、Esc 关闭与焦点复位回归通过。新增的授权失效回退已通过已安装 Host 模块与真实查询写出的公开快照验证：把只读凭证查找指向隔离的空白目录后，服务仍返回原先的积分、5 小时及周窗口和读取时间，并标记为“上次”；本机真实 OAuth 文件、安装源码与已保存积分均未被修改，快照中也没有令牌、临时套餐 Key 或授权头。此次没有改动真实桌面授权来重现失效态，因此“上次”卡片的真机外观仅依据实现与回归测试，不把它当作已实机截图验证。
- 初始版界面与交互经过独立 UI/UX 审查，并修正了半透明胶囊的对比度、窄窗口金额可见性、焦点可达性以及小字号徽标与点击区域；本次新增的积分与用量窗口已通过真实桌面截图检查，并修复了热重载时旧样式节点不更新导致进度条缺失的问题。
- 本插件自己的 MiniMax 登录已实现并通过 `node --test` 的 46 项测试（`test/login.test.js` 与 `test/routes.test.js`），全部以注入的 `fetch` 模拟官方接口运行，覆盖：PKCE 派生与唯一性、设备码请求字段、对外会话不含设备码与校验器、不支持的区域、上游失败不回显响应体、各轮询状态（等待、减速、过期、拒绝、已授权）、令牌续期与轮换、存储解析与按区域删除、并发只续期一次、待完成登录的保存/取消/丢弃，以及不读写桌面授权文件。路由测试覆盖前缀注册、未知路径与错误方法、缺少自定义头、跨站与跨源请求被拒绝、同源请求被接受、请求体格式与大小限制、上游失败只返回错误码、令牌只留在 Host，以及退出登录只影响本插件自己的文件。
- 端到端实机验证（`test/verify-device-login.mjs`，凭据写入隔离临时文件，未写入真实登录文件，也未触碰桌面授权）：向 `https://account.minimax.cn/oauth2/device/code` 发起真实设备授权并在官方页面确认后，`/oauth2/token` 换得访问令牌与刷新令牌（有效期 12 小时，范围 `agent.default`，受众 `agent-backend`）；用该令牌请求 `POST /matrix/api/v1/commerce/get_membership_info` 返回 `status_code: 0` 与积分余额，`GET /backend/account/token_plan_credit` 返回 `status_code: 0` 且包含套餐查询 Key，`GET /backend/account/reset_card/list` 返回 `status_code: 0`。输出中不含任何令牌。卡片上“MiniMax 登录”区域的实际外观仍只依据实现与测试，未做实机截图验证。
- 充值入口的实现与验证：`host/quota.js` 的 `topUpUrlFor(kind, baseURL)` 按服务商种类给出官方页面，`applyTopUpLinks(providers, candidates)` 只为尚无充值链接的卡片补上地址，并把结果交给与服务商链接相同的 `normalizeLinks` 过滤（只保留 `http:` / `https:`）；它在 `collect()` 中于“上次”快照恢复之后、公开缓存写回之前执行，因此授权失效后回看的卡片和查询失败的卡片同样带入口，写回的缓存也记录该地址。`test/links.test.js` 覆盖各服务商的地址与区域选择、未知种类不出链接、服务已提供的链接不被覆盖、危险协议被丢弃、异常输入不抛错；`node --test` 共 58 项全部通过。另以模拟的 `settings` / `llm` / `credentials` 上下文跑通一次 `getSnapshot()`，确认 OpenRouter、Moonshot（`.ai`）、SiliconFlow（`.cn`）与 MiniMax Code（`.io`）四张失败卡片都带上了对应区域的官方地址。
- 充值地址的核验方式（2026-12-17 实际请求，不带登录态）：`platform.kimi.com/console/account` 与 `platform.kimi.ai/console/account` 返回 200“Kimi Console”，而伪造路径 `/console/nonexistent-xyz` 返回 302 → `/`，可确认是真实路由；`platform.moonshot.cn` / `.ai` 的同名路径 301 跳转到对应 `platform.kimi.*`；`openrouter.ai/credits` 308 → `/settings/credits`；`platform.minimax.cn/console/plan` 与 `platform.minimax.io/console/plan` 返回 200，三个域名上的 `/user-center/payment/token-plan`（订阅管理 › M Plan）均 307 → `/console/plan`，`platform.minimaxi.com/console/plan` 302 → `platform.minimax.cn/console/plan`；SiliconFlow 的 `https://cloud.siliconflow.cn/expensebill` 直接来自官方文档 `docs.siliconflow.cn/docs/userguide/faqs/misc_finance` 中“余额充值”的链接。两处未能服务端证实、如实说明：DeepSeek 是单页应用，`platform.deepseek.com/top_up` 对任意路径都返回 200，只能依据其公开文档与教程中普遍引用的官方地址；`cloud.siliconflow.com` 的所有路径在未登录时一律 307 到 `https://account.siliconflow.com/login` 且不带回跳参数，英文文档只链接首页、`/account/ak` 与 `/models`，因此 `https://cloud.siliconflow.com/expensebill` 是按 cn 站同名路由对应的地址，未获服务端路由证据。卡片上“去充值”按钮的实际外观仍只依据实现与测试，未做实机截图验证。

已在运行中的 DSH 里展开额度面板，通过无障碍树确认 DeepSeek 账户卡片的“去充值”指向 `https://platform.deepseek.com/top_up`、MiniMax Code 卡片的“去充值”指向 `https://platform.minimax.cn/console/plan`；当时截图接口不可用，因此按钮的像素级外观没有截图验证，“查询失败的卡片也显示入口”仅由实现与测试保证。

## 许可证

[MIT](LICENSE)。仓库里的 `package.json` 保留 `private: true`：插件按本地目录安装，不发布到 npm。
