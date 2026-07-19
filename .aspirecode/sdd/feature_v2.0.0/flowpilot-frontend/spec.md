# FlowPilot 前端功能规格说明书（spec.md）

> **文档定位**：前端视角的系统设计说明书（精简版），基于用户提供的《FlowPilot-Frontend-SDD-v2.md》。删除或弱化 Java 后端、算法服务、数据库/Redis、CI/CD 具体实现等超出前端职责的内容；保留前端架构、页面路由、组件、状态、API、异常、安全、性能、测试发布与任务拆分。
> 
> **Feature Branch**: `feature_v2.0.0-flowpilot-frontend`
> **创建日期**: 2026-07-19
> **状态**: 进行中（仅 SDD，不进入编码）
> **需求来源**: 用户提供的 `FlowPilot-Frontend-SDD-v2.md`
> **API 契约**: `.aspirecode/sdd/feature_v2.0.0/flowpilot-frontend/api-contract.md`
> **数据模型**: `.aspirecode/sdd/feature_v2.0.0/flowpilot-frontend/data-model.md`
> **涉及端**: 仅前端

---

## 1. 背景、目标与非目标

### 1.1 背景

FlowPilot 是一个"AI 理解 + 人工确认"模式的日程协同助手。根据接口契约，算法/Agent 负责语义理解和任务拆解，但所有正式业务写操作必须由用户调用后端公开命令接口执行。前端的核心职责是：**渲染 Agent 产出、承载用户的确认/编辑动作、以正确的版本号和幂等键把"用户确认后的结果"提交给后端**。

前端工程配套 Node.js 契约模拟后端，使前端团队能够在不依赖 Java/Python/MySQL/Redis 环境的情况下，独立验证接口契约实现。账号密码注册与微信扫码登录（固定二维码图片）作为登录能力的扩展项，纳入统一登录页设计。

### 1.2 目标

1. 严格实现接口契约中定义的请求/响应结构、请求头规则、分页规则、空值规则，不新增、不臆造任何后端未定义的字段。
2. 可在不依赖正式 Java 后端的情况下，通过 Node.js 模拟后端验证全部业务路径与边界场景。
3. 与正式 Spring Boot 后端切换时无需修改任何前端业务代码（仅需修改 `VITE_BACKEND_TARGET` 或反向代理目标）。
4. 所有写操作正确携带 `Idempotency-Key`；所有并发更新操作正确携带 `If-Match` 版本号；前端不得吞掉或伪造这些头。
5. 在统一登录页模型（密码登录 / 账号注册 / 微信扫码）下，设计账号密码注册能力，注册成功后自动使用双令牌登录；微信二维码采用前端固定静态图片资源展示。

### 1.3 非目标

以下内容明确不在本设计范围内，或作为当前阶段的既定简化：

1. **不支持日历拖拽改期**：日历看板仅支持点击查看任务详情，不拖拽或缩放调整时间；修改计划时间通过任务详情或计划编辑表单调用 `PATCH /tasks/{id}/schedule`。
2. **不做业务数据的客户端持久化**：前端不得使用 `localStorage` 缓存任务、计划、提醒、报告或指标等业务数据；跨路由共享的仅是当前浏览器会话生命周期内的易失 UI 上下文。唯一允许的本地存储是 `sessionStorage` 中的 Access/Refresh Token。
3. **微信扫码登录二维码为固定静态图片**：开发联调阶段使用 `public/images/wechat-login-qr.png`；生产环境上线前必须替换为后端按 `challenge_id` 动态下发的二维码。
4. **不支持 `CUSTOM` 报告周期**：`ReportPeriod` 首版仅支持 `WEEKLY`、`MONTHLY`。
5. **UI 侧不暴露 `EMAIL` 提醒/通知渠道**：`ReminderChannel` 保留 `EMAIL` 以兼容契约，但提醒、通知、个人偏好等页面展示和可选项均应过滤 `channel !== 'EMAIL'`。
6. **不涉及 Java 后端、算法服务、数据库/Redis 设计**：这些属于后端 SDD 范畴，本文档仅在契约层面引用它们对前端的约束。
7. **不包含国际化（i18n）**：全部文案为简体中文硬编码。
8. **不包含 CI/CD、容器化、正式环境部署脚本的具体实现**：仅给出发布流程建议，具体流水线由实施阶段确定。
9. **隐藏专注模式（HIDDEN_MODE_KEY）为既有功能**：`router/index.ts` 中存在 `fp_hidden_focus_mode` 逻辑，仅允许 `/goal` 和 `/calendar` 两个路由。本 SDD 不做变更，仅作记录，避免新开发破坏既有行为。

---

## 2. 功能与非功能需求

### 2.1 功能需求（用户端）

| 编号 | 页面/路由 | 功能描述 | 关键后端能力依赖 |
|---|---|---|---|
| Auth | `/login` | 密码登录、账号注册、微信扫码登录三标签页 | `/auth/login`、`/auth/register`、`/auth/wechat/*` |
| U-001 | `/goal` | 智能对话：文本输入 → SSE 流式返回 → 按意图分流 | Agent Session 创建、SSE 流、事件协议 |
| U-002/U-003 | `/plan/:id?` | 计划草案编辑、冲突处理、保存、校验、确认执行、放弃 | Plan GET/PATCH/validate/execute/reject，If-Match，Idempotency-Key，content_hash |
| U-004 | `/calendar` | 日/周/月日历看板（点击查看，不支持拖动）、任务清单、手工创建任务、编辑任务基础信息与计划时间、取消任务 | `dashboard/overview`、`dashboard/calendar`、`tasks` 列表/创建、`PATCH /tasks/{id}`、`PATCH /tasks/{id}/schedule`、`DELETE /tasks/{id}` |
| U-005 | `/progress`、`/tasks/:id` | 执行总览指标、任务明细表（批量完成/删除）、任务详情操作、操作轨迹 | `dashboard/overview`、`tasks` 列表/详情、`:start`/`:progress`/`:complete`/`:postpone`/删除、`tasks:batch-complete`/`tasks:batch-delete`、`tasks/{id}/activities` |
| U-007 | `/reminders` | 提醒规则增删改、站内通知已读、发送历史查看、渠道可用性 | `reminders`、`reminders/create-options`、`notifications`、`notification-deliveries`、`user/available-channels` |
| U-008 | `/reports` | 生成周报/月报、报告列表、报告详情抽屉 | `reports:generate`、`reports` 列表/详情 |
| U-009 | `/profile` | 个人资料、工作偏好、密码修改 | `user/profile`、`user/preferences`、`auth/password` |

### 2.2 功能需求（管理端，要求 `ADMIN`/`SUPER_ADMIN`）

| 编号 | 页面/路由 | 功能描述 | 关键后端能力依赖 |
|---|---|---|---|
| A-001 | `/admin/users` | 用户列表、创建/禁用启用用户、组织管理、管理员授予/收权/降级、超级管理员转移、角色权限、审计日志 | `admin/admins`、`admin/users`、`admin/organizations`、`admin/roles`、`admin/super-admin:transfer`、`admin/audit-logs` |
| A-002 | `/admin/agents` | Agent 启停、Prompt 模板与版本、工具启停与配置、全局策略发布 | `admin/agents`、`admin/prompts`、`admin/tools`、`admin/strategies/current` |
| A-003 | `/admin/traces` | 按状态筛选 Run 列表、查看详情（含事件回放）、导出 | `admin/agent-runs`、`admin/agent-runs/{id}`、`admin/agent-runs:export` |
| A-004 | `/admin/notifications` | 通知渠道启停/密钥配置、渠道测试、消息模板增改 | `admin/notification-channels`、`admin/message-templates` |
| A-005 | `/admin/metrics` | 效果指标总览、指标趋势图（ECharts）、人工干预记录 | `admin/metrics/summary`、`admin/metrics/trends`、`admin/metrics/interventions` |

### 2.3 非功能需求

| 类别 | 需求描述 |
|---|---|
| **契约一致性** | 前端不得引入契约外字段；请求头必须按场景正确携带。 |
| **数据新鲜度** | 列表类页面在挂载时主动拉取最新数据，不做跨页面缓存复用。 |
| **响应可用性** | HTTP 超时默认 20s（`VITE_HTTP_TIMEOUT`），SSE 连接超时默认 65s（`VITE_SSE_TIMEOUT`）。 |
| **可恢复性** | Access Token 过期时通过 Refresh Token 静默续期一次并重放原请求；SSE 断线后用 `Last-Event-ID` 补拉。 |
| **安全边界** | Token 存 `sessionStorage`（非 `localStorage`）；密码类字段不回显、不明文存储。 |
| **兼容性** | TypeScript 编译目标 `ES2022`；面向现代常青浏览器，不支持 IE11。 |
| **可访问性** | 关键图标按钮具备 `aria-label`；AI 运行状态区域使用 `aria-live="polite"`；装饰性图形使用 `aria-hidden`。 |
| **响应式布局** | 断点覆盖 1100px/1024px/900px/767px/480px，移动端侧栏降级为顶部横向导航。 |
| **可测试性** | 配套 Node.js 契约模拟后端 + 自动化测试脚本，覆盖接口操作与字段/契约边界断言。 |

---

## 3. 前端整体架构

### 3.1 分层架构

```
┌──────────────────────────────────────────────────────────────────┐
│  Presentation Layer（Vue SFC：views / layouts / components）      │
│  - views/auth、views/user、views/admin                            │
│  - layouts/UserLayout.vue、layouts/AdminLayout.vue                 │
│  - components/common/EChart.vue、components/user/CalendarBoard.vue │
├──────────────────────────────────────────────────────────────────┤
│  State Layer（Pinia stores，极薄）                                  │
│  - stores/auth.ts   — 当前登录用户、认证态派生属性                  │
│  - stores/workspace.ts — 智能对话→计划确认链路的易失 UI 上下文       │
├──────────────────────────────────────────────────────────────────┤
│  API Client Layer（api/*.ts，按业务域拆分）                         │
│  - api/http.ts（axios 实例、拦截器、Token、幂等/版本头工具）           │
│  - api/auth.ts、api/agent.ts（含 SSE）、api/plans.ts、api/proposals.ts│
│  - api/tasks.ts、api/reminders.ts、api/reports.ts、api/user.ts        │
│  - api/admin.ts                                                     │
├──────────────────────────────────────────────────────────────────┤
│  Contract Layer（types/index.ts）                                    │
│  - 与后端接口契约一一对应的 TS 类型（枚举、DTO、Query）              │
└──────────────────────────────────────────────────────────────────┘
                              │ HTTPS + JWT / SSE
                              ▼
                 Backend `/api/v1/*`（契约冻结，前端可替换实现）
        ┌───────────────────────────┬────────────────────────────┐
        │ 开发/测试：Node.js 契约模拟后端 │ 生产/联调：Spring Boot 后端  │
        │ mock-backend/server.mjs    │ 按同一契约独立部署           │
        └───────────────────────────┴────────────────────────────┘
```

**架构要点**：
- `types/index.ts` 是前端唯一的类型事实来源。
- 视图组件不直接使用 `axios`/`fetch`，一律通过 `api/*.ts` 导出函数。
- Store 极薄，只保存跨路由需要的少量上下文；其余业务数据为页面级 `ref`。
- 模拟后端与正式后端同构可替换：`vite.config.ts` 将 `/api` 代理到 `VITE_BACKEND_TARGET`（默认 `http://localhost:8080`）。

### 3.2 请求/响应总体时序（以智能对话生成计划为例）

```
用户 → IntentView → agentApi.createSession()
                      ↓
                   Backend /api/v1/agent/sessions
                      ↓
IntentView → streamAgentMessage(session.id, { message, client_message_id })
                      ↓
                   Backend SSE
                      ↓
收到 plan.ready 事件 → plansApi.get(plan_id) → 打开计划草案编辑
                      ↓
用户编辑/处理冲突 → plansApi.update(id, version, body) → 保存后跳转 PlanView
                      ↓
PlanView 内：validate → execute（或 reject）
```

---

## 4. 页面、路由和模块划分

### 4.1 路由表（`src/router/index.ts`）

| 路径 | 组件 | 元信息 | 说明 |
|---|---|---|---|
| `/login` | `views/auth/LoginView.vue` | `public: true` | 唯一公开路由，三合一登录 |
| `/` | 重定向 → `/calendar` | — | 用户端默认落地页 |
| `/goal` | `views/user/IntentView.vue` | `title: 智能对话` | U-001 |
| `/plan/:id?` | `views/user/PlanView.vue` | `title: 计划预览与确认` | U-002/U-003，id 可选 |
| `/calendar` | `views/user/CalendarView.vue` | `title: 日程看板` | U-004 |
| `/progress` | `views/user/ProgressView.vue` | `title: 执行进度` | U-005 |
| `/tasks/:id` | `views/user/TaskDetailView.vue` | `title: 任务详情` | U-005 |
| `/reminders` | `views/user/RemindersView.vue` | `title: 提醒通知` | U-007 |
| `/reports` | `views/user/ReportsView.vue` | `title: 自动复盘` | U-008 |
| `/profile` | `views/user/ProfileView.vue` | `title: 个人中心` | U-009 |
| `/admin` | 重定向 → `/admin/metrics` | `admin: true` | 管理端入口 |
| `/admin/users` | `views/admin/UsersView.vue` | `title: A-001 用户与权限` | |
| `/admin/agents` | `views/admin/AgentsView.vue` | `title: A-002 Agent 配置` | |
| `/admin/traces` | `views/admin/TracesView.vue` | `title: A-003 全链路日志` | |
| `/admin/notifications` | `views/admin/NotificationsView.vue` | `title: A-004 通知渠道配置` | |
| `/admin/metrics` | `views/admin/MetricsView.vue` | `title: A-005 效果评估` | |
| `/:pathMatch(.*)*` | 重定向 → `/calendar` | — | 兜底 404 |

### 4.2 路由守卫逻辑

- 公开路由直接放行。
- 无 Access Token 跳转 `/login` 并携带 `redirect`。
- 首次进入时调用 `auth.loadMe()` 补拉当前用户；失败视为未登录。
- 非管理员访问 `/admin/*` 被重定向到 `/calendar`。
- 隐藏专注模式开启时，仅允许 `/goal` 和 `/calendar`（非 admin 路由）。

### 4.3 布局模块

| 布局 | 使用范围 | 结构 |
|---|---|---|
| `UserLayout` | 用户端路由 | 可折叠侧栏 + 顶部 Header + router-view |
| `AdminLayout` | 管理端路由 | 可折叠侧栏 + 顶部 Header + router-view |

两套布局均实现侧栏折叠（`collapsed` ref，刷新重置）与移动端降级（≤767px 时侧栏变顶部横向导航）。

---

## 5. 核心组件设计

### 5.1 `CalendarBoard.vue`

- 纯展示 + 布局计算组件，不发起网络请求。
- Props：`calendar: CalendarData`、`view: CalendarView`。
- Emits：`open-task(taskId: string)`。
- 月视图：周一起始的 7 列网格，首尾空白单元格补齐。
- 日/周视图：00:00–24:00 时间轴，任务按 `planned_start_at`/`planned_end_at` 绝对定位。
- 跨日任务分段渲染，带虚线提示和"跨日/承接/延续"小字。
- 无拖拽交互，只绑定 `click`。

### 5.2 `EChart.vue`

- 通用 ECharts 封装，首个版本用于 `MetricsView` 指标趋势。
- Props：`option: EChartsOption`、`height: string`（默认 `320px`）。
- 响应式 `watch`、窗口 resize 监听、`onBeforeUnmount` 时 dispose。

### 5.3 `UserLayout.vue` / `AdminLayout.vue`

- 结构对称，侧栏 + Header + 主区。
- `UserLayout` 中管理端入口 `v-if="auth.isAdmin"`。
- 路由守卫兜底，不依赖菜单是否显示。

---

## 6. 状态管理和数据流

### 6.1 Pinia Store

**`stores/auth.ts`**：当前用户、认证态派生属性、登录/注册/登出/加载当前用户。

**`stores/workspace.ts`**：
- `activeSession`：当前 Agent 会话
- `activeRunId`：当前 Run ID
- `activePlanId`：当前计划草案 ID
- `lastEventId`：SSE 最后事件 ID
- `originalText`：用户原始输入
- `intent`：解析后的意图
- `plan`：当前计划草案

该 store 只保存当前浏览器会话生命周期中的 UI 上下文，不持久化，刷新页面即丢失。

### 6.2 数据流

- View → `api/*.ts` → `request<T>()` → axios 拦截器 → 后端 → 响应拦截器 → View 更新本地 ref → 重渲染。
- SSE 数据流独立于 axios，使用 `@microsoft/fetch-event-source`。
- 乐观锁版本号随实体本身流转，更新前直接取当前 `ref.version` 传给 `versionHeaders()`。
- 不引入全局实体缓存层，各页面独立拉取数据。

---

## 7. API 契约与异常处理

### 7.1 基础约定

- 协议：HTTPS（生产）
- 编码：UTF-8
- 媒体类型：`application/json`；SSE 为 `text/event-stream`
- 时间格式：ISO 8601 带时区
- ID：字符串，前端不转 Number
- 分页：游标分页，limit 默认 20，最大 100
- 排序：`sort=field:asc,other:desc`
- API 版本：前端只访问 `/api/v1/*`
- 字段命名：JSON 一律 `snake_case`

### 7.2 请求头规则

详见 `api-contract.md`。关键：
- 更新接口必须携带 `If-Match`。
- 创建/执行/批量接口必须携带 `Idempotency-Key`。
- SSE 恢复可携带 `Last-Event-ID`。

### 7.3 前端异常处理策略

1. 全局兜底：`http.ts` 响应拦截器对非 2xx 响应调用 `ElMessage.error(message)`。
2. 401 静默续期：仅针对普通 axios 请求，多个并发请求共享同一个刷新 Promise。
3. 静默请求：微信扫码轮询标记 `silent: true`。
4. 业务级二次确认：高风险写操作（执行计划、执行提案、取消/删除任务、批量操作、放弃计划、超管转移）使用 `ElMessageBox.confirm`。
5. 表单级前端预校验：用于提升体验，最终正确性以后端响应为准。
6. SSE 异常：`onerror` 中记录错误并展示；取消按钮只中止本地连接和请求 `cancelRun`，不撤销已产生的业务副作用。

---

## 8. 权限、安全和隐私

### 8.1 认证机制

- JWT Access Token + Refresh Token 双令牌，均存 `sessionStorage`。
- 登录、注册、微信扫码三条路径最终落到 `LoginData` 结构，由 `auth` store 统一处理。
- Token 刷新为被动触发（收到 401 才刷新），不包含基于 `expires_in` 的主动提前续期调度。

### 8.2 路由与菜单级授权

- 路由守卫区分：未登录、已登录非管理员访问 admin、隐藏专注模式。
- `UserLayout` 中管理端入口条件渲染，但不能替代路由守卫。
- 首版主要按 `role` 做粗粒度授权，不基于 `permissions` 数组做细粒度按钮级权限控制。

### 8.3 隐私与敏感信息处理

- 手机号/邮箱：使用后端返回的掩码字段展示。
- 密码：全程 `type="password"` + `show-password`；修改密码需同时提供旧密码。
- 通知渠道密钥：`app_secret` 只写不回显。

---

## 9. 性能、兼容性和可访问性

### 9.1 性能

- 路由级懒加载：每个视图通过 `() => import('@/views/...')` 引入。
- SSE 增量渲染：U-001 使用 `text.delta` 逐字追加。
- 分页上限保护：limit 默认 20、最大 100。
- 图表资源生命周期管理：`EChart.vue` 卸载时 dispose。
- 请求超时可配置：通过环境变量 `VITE_HTTP_TIMEOUT` 和 `VITE_SSE_TIMEOUT`。

### 9.2 兼容性

- TypeScript 编译目标 `ES2022`。
- 面向现代常青浏览器，不支持 IE11。
- 响应式断点：1100px / 1024px / 900px / 767px / 480px。

### 9.3 可访问性

- 图标按钮具备 `aria-label`。
- 装饰性图形 `aria-hidden="true"`。
- U-001 AI 运行状态区域使用 `aria-live="polite"`。
- 日历事件按钮提供完整 `aria-label`。
- 基础表单控件利用 Element Plus 自带标签关联与键盘可达性。

---

## 10. 测试、监控、发布和回滚

### 10.1 测试体系

前端工程配套：
- `mock-backend/server.mjs`：Node.js 契约模拟后端
- `scripts/dev-with-mock.mjs`：同时启动模拟后端与 Vite
- `scripts/test-all-frontend-apis.mjs`：覆盖全部 API 操作
- `scripts/test-contract-edge-cases.mjs`：覆盖字段/边界/契约场景

npm 脚本：
- `npm run typecheck`：纯类型检查
- `npm run build`：先类型检查再构建
- `npm run test:api`：运行 API 测试
- `npm run test:contract`：运行契约边界测试
- `npm run test:frontend`：依次执行 typecheck → build → test:api → test:contract

### 10.2 监控设计

- 每个请求自动携带 `X-Request-Id`，后端响应携带 `trace_id`。
- 用户错误提示直接来自后端 `message` 字段。
- 管理端 A-003 提供 Agent Run 级别事件回放能力。

### 10.3 发布流程建议

1. 在当前迭代分支上完成功能开发（对照接口契约，不新增字段）
2. 记录本轮新增/修改的接口与页面行为
3. 运行 `npm run test:frontend`
4. 整理自动化结果进验证报告
5. 提升 `package.json` 中的 version 字段
6. 构建产物交付运维部署到 Nginx/CDN，并将 `/api/*` 反向代理到 Java 后端

### 10.4 回滚策略

- 前端产物是纯静态资源，不依赖客户端持久化的业务数据，回滚只需重新发布上一版本静态资源。
- 前端与后端通过契约解耦，只要后端契约无破坏性变更，前端可独立回滚。
- 若前端版本依赖新增/变更接口，回滚时需确认目标后端版本是否仍提供该接口。

---

## 11. 技术选型、权衡和风险

### 11.1 技术选型理由

| 选型 | 选用理由 |
|---|---|
| Vue 3 + <script setup> | 组合式 API 便于把表单状态、校验、API 调用聚合在单文件组件内 |
| Element Plus | 提供表格、表单、弹窗、时间选择器等企业后台常用组件 |
| Pinia | 与 Vue 3 Composition API 天然契合，轻量 |
| Axios | 拦截器成熟，便于集中实现 Token 注入、401 续期、统一错误提示 |
| dayjs | 体积小、API 与 Moment 类似，用于时间格式化与日历运算 |
| ECharts | 管理端指标趋势图标准选择 |
| Vite | 开发环境启动与热更新速度快，proxy 支持后端可替换 |
| Node.js 内置 `http` 模拟后端 | 零额外依赖，前端验证工程轻量 |

### 11.2 关键权衡

| 权衡点 | 选择 | 代价 |
|---|---|---|
| 无全局实体缓存 vs 缓存层 | 选择每页面独立拉取 | 同一数据可能被重复请求 |
| Token 存 sessionStorage vs httpOnly Cookie | 选择前者 | 存在 XSS 场景下 Token 被读取的理论风险 |
| 计划草案编辑 UI 内嵌 vs 独立组件 | 首个版本内嵌 | 页面复杂度上升，与 PlanView 存在部分逻辑重复 |
| 前端预校验 + 后端校验 vs 只依赖后端 | 两者都做 | 需要维护两套规则，存在规则漂移风险 |
| 无 i18n vs 提前接入 | 当前不做 | 未来多语言改造成本随文案量线性增长 |

### 11.3 风险清单与建议

| 风险 | 建议 |
|---|---|
| 缺少组件级/E2E 自动化测试 | 引入 Vitest + Vue Test Utils + Playwright |
| 缺少前端错误监控/APM | 评估接入前端异常监控 SDK，同步制定脱敏规则 |
| 缺少 CI/CD | 补充标准 CI 流水线 |
| 列表页无共享缓存，重复请求 | 数据规模增长后评估 TanStack Query / SWR 思路 |
| Token 刷新被动触发，无提前续期 | 评估基于 `expires_in` 的主动续期；SSE 连接单独处理 |
| 计划草案编辑逻辑与 PlanView 重复 | 后续抽取共享的"计划子任务编辑表单"组件 |
| `permissions`/`data_scope` 消费不充分 | 明确产品是否需要按钮级权限 |
| 微信登录二维码为静态测试图片 | 生产上线前替换为动态 `qr_code_url` |
| 未做浏览器兼容性专项验证 | 明确目标浏览器矩阵后评估 polyfill |

---

## 12. 开发任务拆分与验收标准

详见同目录 `coding-tasks.yaml`。任务按基础设施、认证、U-001~U-009、A-001~A-005 拆分，每个任务包含验收标准、优先级、依赖关系与预期产出文件。

---

## 13. 与后端联调合并说明

1. 前端以 `src/types/index.ts` 和 `src/api/*.ts` 作为契约消费方的事实来源。
2. 后端 SDD 中的接口契约应与 `api-contract.md` 对齐；若后端字段变更，需同步更新前端类型和 API 函数。
3. 联调前，前端应在 Node.js 模拟后端上通过 `npm run test:frontend` 全部测试，证明自身严格遵循契约。
4. 前后端合并时，重点对齐：统一响应信封、请求头规则、SSE 事件协议、错误码、枚举值、时间格式、ID 类型。
