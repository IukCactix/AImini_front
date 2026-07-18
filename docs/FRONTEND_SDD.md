# FlowPilot 前端软件设计文档（SDD）

> 文档版本：1.0  
> 对应前端版本：v1.2.0  
> 生成日期：2026-07-18  
> 适用范围：FlowPilot 前端工程（Vue 3 + TypeScript + Vite）与 Node.js 模拟后端验证项目

---

## 1. 引言

### 1.1 编写目的

本文档面向前端开发、测试、架构评审人员，描述 FlowPilot 前端的整体软件设计，包括：

- 系统定位、边界与假设
- 技术选型及决策依据
- 前端分层架构、模块划分、目录结构
- 路由与权限控制
- 状态管理
- 接口封装与数据流
- 关键业务场景（登录、Agent SSE、计划确认、任务看板、对话提案）的实现设计
- 与模拟后端/正式后端的对接边界
- 质量保障与测试策略
- 已知限制与演进方向

### 1.2 项目背景

FlowPilot 是一个面向个人和团队的 **AI 日程协同助手** 前端原型项目。本项目用于在没有 Java/Spring Boot 后端、MySQL、Redis 等基础设施的情况下，独立验证前端页面与 `/api/v1/*` 接口的对接。所有业务数据由 Node.js 模拟后端在内存中维护，前端不持久化任务、计划、提醒、报告或指标等业务数据。

### 1.3 术语表

| 术语 | 说明 |
|---|---|
| PRD | Product Requirements Document，产品需求文档 |
| SDD | Software Design Document，软件设计文档 |
| SSE | Server-Sent Events，服务端单向事件流 |
| JWT | JSON Web Token，本项目中用于 Bearer 认证 |
| Idempotency-Key | 幂等键，创建/执行/批量命令必须携带 |
| If-Match | HTTP 请求头，携带资源版本号，用于乐观锁 |
| Cursor | 游标分页，列表接口统一采用 |
| Hermes | 内部算法服务代号，浏览器不直连 |
| mock backend | `mock-backend/server.mjs` 提供的 Node.js 模拟后端 |

---

## 2. 设计目标与约束

### 2.1 设计目标

| 目标 | 说明 |
|---|---|
| 接口契约先行 | 前端代码严格对接 v4.0 API 契约，正式后端替换后可零改动切换。 |
| 独立可验证 | 前端通过 Vite proxy 或 `dev:mock` 脚本即可连到本地 Node 模拟后端，完成完整交互验证。 |
| 状态不持久化 | 前端不使用 localStorage 保存业务状态，刷新页面后从后端重新加载。 |
| 模块清晰 | 视图、API、状态、类型、工具职责分离，便于并行开发和单模块迭代。 |
| 安全兜底 | 前端仅负责正确传递版本、幂等键、用户确认；所有业务校验由后端最终负责。 |

### 2.2 设计约束

| 约束 | 说明 |
|---|---|
| 浏览器不直连算法服务 | 所有 Agent 交互必须通过 Java Gateway 的 `/api/v1/agent/*` 接口。 |
| Token 存储位置 | Access/Refresh Token 仅使用 `sessionStorage`，关闭标签页即失效。 |
| 接口基线 | 统一响应 `ApiEnvelope<T>`，HTTP 204 不解析 JSON，不允许二次 data 包装。 |
| 创建/执行/批量需幂等 | 必须自动生成并携带 `Idempotency-Key`。 |
| 更新需版本号 | 必须携带 `If-Match: "<version>"`，冲突时提示刷新。 |

---

## 3. 系统总体架构

### 3.1 技术栈

| 层级 | 技术 |
|---|---|
| 运行时框架 | Vue 3.5.13（Composition API） |
| 构建工具 | Vite 6.2.2 |
| 语言 | TypeScript 5.7.3（strict） |
| 状态管理 | Pinia 2.3.1 |
| 路由 | Vue Router 4.5.0（Web History） |
| UI 组件库 | Element Plus 2.9.7 |
| HTTP 客户端 | Axios 1.7.9 |
| 日期处理 | dayjs 1.11.13 |
| 甘特图 | dhtmlx-gantt 9.0.11 |
| 图表 | ECharts 5.6.0 |
| SSE 库 | `@microsoft/fetch-event-source` 2.0.1 |
| 图标 | `@element-plus/icons-vue` 2.3.1 |

### 3.2 分层架构

```text
┌─────────────────────────────────────────────────────────────────┐
│                         表现层（Presentation）                     │
│  ┌─────────────┐  ┌─────────────┐  ┌───────────────────────────┐  │
│  │   Views     │  │  Layouts    │  │       Components          │  │
│  │  页面视图   │  │  布局容器   │  │   通用组件 / 业务组件      │  │
│  └──────┬──────┘  └──────┬──────┘  └─────────────┬─────────────┘  │
│         │                │                       │               │
│  ┌──────┴────────────────┴───────────────────────┘               │
│  │                    Vue Router 路由层                           │
│  │          全局导航守卫：token/权限/标题                          │
│  └──────────────────────────────────────────────────────────────┘
│                         状态管理层（State）                       │
│  ┌─────────────────────┐  ┌─────────────────────────────────┐   │
│  │   auth.ts（Pinia）   │  │  workspace.ts（Pinia，仅内存）   │   │
│  │  登录态、用户信息    │  │  当前会话/Run/计划上下文          │   │
│  └─────────────────────┘  └─────────────────────────────────┘   │
│                         接口封装层（API）                       │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────┐│
│  │ http.ts  │ │ auth.ts  │ │ agent.ts │ │ tasks.ts │ │plans.ts││
│  │统一请求  │ │认证接口   │ │Agent SSE │ │任务接口   │ │计划接口││
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └────────┘│
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐          │
│  │proposals │ │reminders │ │ reports  │ │  user.ts │          │
│  │ 提案接口 │ │提醒通知   │ │ 报告接口  │ │ 用户中心  │          │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘          │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  admin.ts（管理端接口聚合）                                │  │
│  └──────────────────────────────────────────────────────────┘  │
│                         类型与工具层                            │
│  ┌────────────┐  ┌────────────┐  ┌────────────────────────┐    │
│  │ types/     │  │ utils/     │  │ assets/                │    │
│  │ 全局 TS 类型│  │ 格式化工具  │  │ 全局样式               │    │
│  └────────────┘  └────────────┘  └────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────┐
│                   后端接口（/api/v1/*）                            │
│  ┌─────────────────────┐  ┌─────────────────────────────────┐   │
│  │  Node.js Mock Backend│  │  Spring Boot（正式环境）          │   │
│  │  mock-backend/server│  │  同一接口契约                     │   │
│  └─────────────────────┘  └─────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

### 3.3 目录结构

```text
frontend/
├── src/
│   ├── api/                 # 接口封装层（按业务域拆分）
│   │   ├── http.ts          # Axios 实例、统一请求、token、拦截器
│   │   ├── auth.ts          # 认证相关接口
│   │   ├── agent.ts         # Agent 会话与 SSE
│   │   ├── plans.ts         # 计划草案相关接口
│   │   ├── tasks.ts         # 任务与看板接口
│   │   ├── proposals.ts     # 变更提案接口
│   │   ├── reminders.ts     # 提醒、通知、投递接口
│   │   ├── reports.ts       # 复盘报告接口
│   │   ├── user.ts          # 用户资料与偏好接口
│   │   └── admin.ts         # 管理端接口聚合
│   ├── components/          # 组件
│   │   ├── common/          # 通用组件（EChart.vue）
│   │   └── user/            # 用户端业务组件（GanttBoard.vue）
│   ├── layouts/             # 布局
│   │   ├── UserLayout.vue   # 用户端侧边栏+顶部
│   │   └── AdminLayout.vue  # 管理端侧边栏+顶部
│   ├── router/              # 路由
│   │   └── index.ts         # 路由表 + 导航守卫
│   ├── services/            # 预留服务层（当前未使用）
│   ├── stores/              # Pinia 状态
│   │   ├── auth.ts          # 登录态与用户信息
│   │   └── workspace.ts     # 当前会话/计划内存态
│   ├── types/               # 全局 TypeScript 类型
│   │   └── index.ts         # 枚举、接口、通用结构
│   ├── utils/               # 工具函数
│   │   └── format.ts        # 日期、状态、优先级格式化
│   ├── assets/              # 静态资源
│   │   └── main.css         # 全局样式与工具类
│   ├── views/               # 页面视图
│   │   ├── auth/            # 登录
│   │   ├── user/            # 用户端 9 个页面
│   │   └── admin/           # 管理端 5 个页面
│   ├── App.vue              # 根组件（仅 <router-view />）
│   ├── main.ts              # 入口
│   └── vite-env.d.ts        # 环境类型
├── mock-backend/
│   └── server.mjs             # Node.js 模拟后端（70+ 路由）
├── scripts/                   # 测试与开发脚本
│   ├── dev-with-mock.mjs
│   ├── test-all-frontend-apis.mjs
│   └── test-contract-edge-cases.mjs
├── docs/                        # 接口与集成文档
│   ├── FRONTEND_BACKEND_API.md
│   └── FRONTEND_HERMES_AGENT_INTEGRATION.md
├── vite.config.ts
├── tsconfig.json
└── package.json
```

---

## 4. 应用入口与路由设计

### 4.1 入口挂载

`src/main.ts`：

```ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import 'dhtmlx-gantt/codebase/dhtmlxgantt.css'
import App from './App.vue'
import router from './router'
import './assets/main.css'

createApp(App).use(createPinia()).use(router).use(ElementPlus).mount('#app')
```

说明：
- 全局注册 Pinia、Vue Router、Element Plus。
- 导入 dhtmlx-gantt 与 Element Plus 的全局 CSS，避免在单个组件中重复引入。

`src/App.vue`：

```vue
<template><router-view /></template>
```

说明：根组件只负责承载路由视图，所有页面逻辑下沉到布局层和视图层。

### 4.2 路由表

`src/router/index.ts` 定义了 4 类路由：

| 类型 | 路由 | 说明 |
|---|---|---|
| 公开 | `/login` | 密码登录与微信扫码登录 |
| 用户端 | `/goal`、`/plan/:id?`、`/calendar`、`/progress`、`/tasks/:id`、`/query`、`/reminders`、`/reports`、`/profile` | 普通用户入口 |
| 管理端 | `/admin/*` | 管理员权限入口 |
| 兜底 | `/:pathMatch(.*)*` | 未匹配路由重定向到 `/calendar` |

### 4.3 路由守卫

全局前置守卫 `router.beforeEach` 负责：

1. 公开路由直接放行。
2. 检查 `sessionStorage` 中是否存在 access token。
3. 未登录时跳转 `/login`，并附带 `redirect` 参数以便登录后回跳。
4. 已登录时调用 `auth.loadMe()` 加载当前用户。
5. 访问管理端路由时校验 `auth.isAdmin`，否则拦截到 `/calendar`。

全局后置守卫 `router.afterEach` 设置页面标题：

```ts
document.title = `${String(to.meta.title || 'FlowPilot')} · FlowPilot`
```

---

## 5. 布局设计

### 5.1 用户端布局 `UserLayout.vue`

- 左侧固定侧边栏（宽度 230px），包含用户端主要菜单。
- 顶部 Header 展示副标题、角色标签、用户名、退出按钮。
- 主内容区渲染 `<router-view />`。
- 当用户角色为 `ADMIN`/`SUPER_ADMIN` 时，菜单显示“管理后台”入口。

### 5.2 管理端布局 `AdminLayout.vue`

- 左侧深色侧边栏（宽度 240px），包含 A-001 到 A-005 管理菜单。
- 顶部 Header 显示用户名和角色。
- 提供“返回用户端”入口。

---

## 6. 状态管理设计

### 6.1 `auth.ts`（认证与用户信息）

Store 定义了以下状态与计算属性：

| 名称 | 类型 | 说明 |
|---|---|---|
| `user` | `CurrentUser \| null` | 当前用户对象 |
| `loading` | `boolean` | 登录加载态 |
| `initialized` | `boolean` | 是否已初始化登录态 |
| `authenticated` | `computed` | 是否已登录 |
| `isAdmin` | `computed` | 是否为管理员或超级管理员 |
| `isSuperAdmin` | `computed` | 是否为超级管理员 |

Actions：
- `login(username, password)`：密码登录，成功后写入 token 和用户信息。
- `loginByWechat(challengeId, code)`：微信验证码登录。
- `loadMe()`：基于当前 token 获取当前用户，失败则清理登录态。
- `logout()`：调用后端注销接口，并清理本地登录态。

说明：token 读写封装在 `api/http.ts` 的 `tokenStore` 中，但认证业务逻辑由 `auth.ts` 统一收口。

### 6.2 `workspace.ts`（工作区内存态）

该 Store 仅保存当前浏览器生命周期内的 UI 上下文：

| 状态 | 说明 |
|---|---|
| `activeSession` | 当前 Agent 会话 |
| `activeRunId` | 当前运行 ID |
| `activePlanId` | 当前计划 ID |
| `lastEventId` | SSE 最后事件 ID |
| `originalText` | 原始输入文本 |
| `intent` | 解析后的意图 |
| `plan` | 当前计划对象 |

说明：
- 该 Store 明确不做任何持久化（localStorage/sessionStorage 均不使用）。
- 页面刷新后通过后端接口或重新创建会话恢复。

---

## 7. 接口封装层设计

### 7.1 `http.ts`（统一 HTTP 基础层）

`http.ts` 是所有 API 的底层依赖，核心职责：

| 功能 | 实现说明 |
|---|---|
| Axios 实例创建 | `baseURL` 默认 `/api/v1`，超时 20s，请求头 `Content-Type: application/json` |
| Token 存储 | `sessionStorage` 存储 `access_token` 和 `refresh_token` |
| 请求拦截器 | 自动附加 `Authorization: Bearer <token>` 和 `X-Request-Id` |
| 响应拦截器 | 401 时尝试刷新 access token；刷新失败跳转登录页 |
| 统一响应解包 | `request<T>` 函数将 `ApiEnvelope<T>` 解包为 `T`；204 返回 `undefined` |
| 辅助工具 | `idempotencyHeaders()`、`versionHeaders()`、`downloadFile()` |

401 刷新逻辑：

```ts
if (error.response?.status === 401 && original && !original._retried && tokenStore.refresh()) {
  original._retried = true
  refreshing ||= refreshAccessToken().finally(() => { refreshing = null })
  const token = await refreshing
  original.headers.Authorization = `Bearer ${token}`
  return http.request(original)
}
```

### 7.2 API 模块拆分

按业务域拆分为 9 个 API 文件，每个文件使用命名空间对象暴露接口：

| API 文件 | 覆盖接口 | 说明 |
|---|---|---|
| `auth.ts` | `/auth/*`、微信 challenge | 登录认证 |
| `agent.ts` | `/agent/sessions/*`、`/agent/runs/*`、SSE | Agent 会话与流式事件 |
| `plans.ts` | `/plans/:id`、`:validate`、`:execute`、`:reject` | 计划草案 |
| `tasks.ts` | `/dashboard/*`、`/tasks/*`、批量 | 看板与任务 |
| `proposals.ts` | `/action-proposals/*` | 变更提案 |
| `reminders.ts` | `/reminders`、`/notifications`、`/notification-deliveries` | 提醒通知 |
| `reports.ts` | `/reports` | 复盘报告 |
| `user.ts` | `/user/profile`、`/user/preferences` | 用户中心 |
| `admin.ts` | `/admin/*` | 19 组管理接口 |

### 7.3 SSE 设计

`agent.ts` 中 `streamAgentMessage` 函数封装了 SSE 流：

```ts
export async function streamAgentMessage(
  sessionId: string,
  body: { message: string; client_message_id: string; intent_hint?: IntentType | null },
  handlers: AgentStreamHandlers,
  signal?: AbortSignal,
  lastEventId?: string
) { ... }
```

SSE 公共事件类型：

| 事件 | 含义 |
|---|---|
| `run.started` | Run 开始 |
| `run.status` | 阶段状态更新 |
| `text.delta` | 流式文本增量 |
| `intent.parsed` | 意图解析结果 |
| `clarification.required` | 需要用户补充信息 |
| `plan.ready` | 计划草案已生成 |
| `action.proposed` | 对话写操作提案 |
| `report.ready` | 复盘报告已生成 |
| `run.completed` | Run 完成 |
| `run.failed` | Run 失败 |
| `heartbeat` | 心跳，保持连接 |

SSE 恢复机制：
- 断线时通过 `Last-Event-ID` 头恢复。
- 也可通过 `GET /agent/runs/:id/events?after_event_id=...` 补拉事件。
- 页面刷新后通过会话/Run 查询恢复，不使用 localStorage 保存业务数据。

---

## 8. 类型系统设计

### 8.1 类型组织

所有类型集中定义在 `src/types/index.ts`，便于前后端契约对齐和统一维护。类型分为：

- **枚举类型**：业务状态、角色、优先级、渠道等 34 个枚举。
- **通用结构**：`ApiEnvelope<T>`、`ApiErrorDetail`、`ApiErrorEnvelope`、`CursorPage<T>`、`CursorQuery`。
- **领域模型**：Task、Plan、AgentSession、AgentRun、Reminder、Notification、Report、用户、管理员等。

### 8.2 关键接口示例

统一响应信封：

```ts
export interface ApiEnvelope<T> {
  code: 'OK' | string
  message: string
  data: T
  trace_id: string
}
```

游标分页：

```ts
export interface CursorPage<T> {
  items: T[]
  next_cursor: string | null
  has_more: boolean
}
export interface CursorQuery {
  cursor?: string
  limit?: number
  sort?: string
}
```

---

## 9. 关键业务场景设计

### 9.1 登录与认证

`LoginView.vue` 支持两种登录方式：

1. **密码登录**：输入用户名密码，调用 `auth.login()`，成功后跳转 `redirect` 或 `/calendar`。
2. **微信扫码登录**：生成 challenge、轮询状态、输入验证码，调用 `auth.loginByWechat()`。

微信扫码轮询：
- 点击“生成二维码”后创建 challenge，并启动 1.8s 间隔轮询。
- 轮询 2 次后端自动返回 `SCANNED` 状态。
- 用户输入验证码（测试固定为 `123456`）后完成登录。

### 9.2 计划生成与确认

流程：

```text
用户输入目标（IntentView）
  → Agent SSE 触发 plan.ready
  → 跳转 /plan/{plan_id}
  → GET /plans/{id} 读取草案
  → 用户编辑/拖拽调整（GanttBoard 或列表）
  → 处理冲突（采纳建议或忽略）
  → PATCH /plans/{id} 保存（携带 If-Match）
  → POST /plans/{id}:validate 后端校验，冻结为 READY
  → 用户确认 + content_hash
  → POST /plans/{id}:execute 执行（携带 If-Match + Idempotency-Key + content_hash）
  → 后端原子创建任务、日程块、提醒
  → 前端跳转 /calendar
```

`PlanView.vue` 设计要点：
- 支持甘特图与列表两种视图切换。
- 甘特图通过 `dhtmlx-gantt` 实现拖拽编辑，编辑后触发 `change` 事件更新本地 items。
- 冲突处理：可采纳后端建议、忽略冲突（必须输入原因）。
- 执行前必须勾选确认框，并展示任务数、日程数、提醒数统计。
- 执行成功后清空 workspace 中的计划上下文。

### 9.3 任务日程看板

`CalendarView.vue` 聚合三类数据：
- 顶部统计卡片：`/dashboard/overview`
- 日历条：`/dashboard/calendar`
- 任务列表：`/tasks`（支持筛选、分页、批量）

交互：
- 日/周/月视图切换，支持上下翻页和回到今天。
- 筛选条件：状态、优先级、仅逾期、关键词。
- 任务行内操作：开始、完成、编辑、删除。
- 批量选择后支持批量完成、批量删除。
- 双击任务行打开编辑弹窗，未选中任务时“手工创建”打开创建弹窗。

### 9.4 对话查询与变更提案

`QueryView.vue` 实现聊天式交互：

```text
用户发送消息
  → 创建/复用 Agent Session
  → POST /agent/sessions/{id}/messages:stream
  → 接收 SSE 事件
  → 查询类：text.delta + run.completed
  → 变更类：action.proposed → 展示前后值对比卡片
  → 用户确认 → POST /action-proposals/{id}:execute
  → 用户拒绝 → POST /action-proposals/{id}:reject
```

设计要点：
- 流式文本实时追加到聊天列表。
- `action.proposed` 事件触发后读取提案详情，展示变更前后 JSON。
- 所有写操作必须用户确认后才执行，避免误操作。
- 支持取消当前 Run（AbortController + `/agent/runs/:id/cancel`）。

---

## 10. 组件设计

### 10.1 通用组件

| 组件 | 路径 | 职责 |
|---|---|---|
| `EChart.vue` | `components/common/EChart.vue` | 封装 ECharts 初始化、响应式 resize、销毁 |

### 10.2 用户端业务组件

| 组件 | 路径 | 职责 |
|---|---|---|
| `GanttBoard.vue` | `components/user/GanttBoard.vue` | 封装 dhtmlx-gantt，支持只读/编辑模式、任务点击、拖拽更新 |

### 10.3 GanttBoard 关键设计

- `props.items` 变化时重新渲染。
- `readonly` 变化时动态切换拖拽和编辑能力。
- 通过 `onTaskClick` 事件触发 `select`。
- 通过 `onAfterTaskDrag` 事件触发 `change`，返回更新后的 items。
- 组件卸载时清理事件监听和 gantt 实例。

---

## 11. 工具与样式设计

### 11.1 工具函数

`src/utils/format.ts` 提供：

| 函数 | 说明 |
|---|---|
| `fmtDateTime` | 日期时间格式化（YYYY-MM-DD HH:mm） |
| `fmtDate` | 日期格式化（YYYY-MM-DD） |
| `fmtMinutes` | 分钟转小时/分钟显示 |
| `roleName` | 角色中文映射 |
| `statusName` | 任务状态中文映射 |
| `priorityName` | 优先级中文映射 |
| `channelName` | 渠道中文映射 |
| `statusTagType` | Element Tag 类型映射 |
| `priorityTagType` | Element Tag 类型映射 |

### 11.2 全局样式

`src/assets/main.css` 提供：
- 全局字体、基础背景色、box-sizing。
- `html, body, #app` 高度 100%。
- 工具类：`.page`、`.page-header`、`.page-title`、`.toolbar`、`.card-grid`、`.metric-card`、`.panel`、`.muted`、`.danger`、`.flex`、`.sticky-actions`、`.chat-bubble` 等。
- 冲突提示样式、登录页背景。

---

## 12. 与后端的对接边界

### 12.1 接口基线

- 基线：`v4.0 PRD` + `FRONTEND_BACKEND_API.md`。
- 所有接口以 `/api/v1` 为前缀。
- 成功响应格式：`{ code: 'OK', message: 'success', data, trace_id }`。
- 业务错误码在 `code` 字段中，HTTP 状态码表达协议结果。

### 12.2 关键约定

| 约定 | 前端实现 |
|---|---|
| 字段命名 | `snake_case`，由 TypeScript 类型定义约束 |
| 时间格式 | ISO 8601 带时区，使用 `dayjs` 解析/格式化 |
| 外部 ID | 字符串处理，不转 Number |
| 认证 | 除登录外，所有请求携带 `Authorization: Bearer <token>` |
| 更新资源 | 通过 `versionHeaders(version)` 生成 `If-Match` |
| 创建/执行/批量 | 通过 `idempotencyHeaders()` 生成 `Idempotency-Key` |
| SSE 恢复 | 通过 `Last-Event-ID` 和补拉接口 |

### 12.3 与 Java 后端联调

- 只启动前端：`npm run dev`。
- Vite 将 `/api/*` 转发到 `http://127.0.0.1:8080`（可通过 `VITE_BACKEND_TARGET` 覆盖）。
- 前端代码无需改动，接口契约一致。

### 12.4 与 Hermes 算法服务的边界

- 浏览器不直连 Hermes。
- 链路：Vue → Java `/api/v1/agent/*` → Algorithm/Hermes `/internal/v1/*`。
- 前端不发送 `user_id`、Hermes Key、委托令牌或算法配置快照。
- 所有计划和写操作由 Java 保存草案并经用户确认后执行。

---

## 13. 模拟后端设计

### 13.1 定位

`mock-backend/server.mjs` 是轻量级 Node.js HTTP 服务，用于：
- 在没有正式后端时独立验证前端。
- 完整实现 v4.0 接口契约，包括认证、Agent SSE、计划、任务、提醒、通知、报告、管理端等。
- 所有数据保存在进程内存中，重启后恢复预置种子状态。

### 13.2 路由实现

- 自定义路由编译器 `compilePattern`，支持 `:param` 参数匹配。
- 70+ 条路由，按 `FRONTEND_ROUTE_IDS` 列表注册。
- 路由配置支持 `{ auth: true, admin: true, root: true, sse: true }` 等选项。

### 13.3 状态与数据

`createSeedState()` 创建预置数据：

| 数据 | 存储方式 |
|---|---|
| 用户 | `Map` |
| 任务 | `Map` |
| 计划 | `Map` |
| 会话/Run/事件 | `Map` |
| 提案/提醒/通知 | `Map` |
| 报告 | `Map` |
| 组织树 | 数组 |
| Agent/Prompt/工具/策略 | 数组/Map |
| 渠道/模板/审计/干预 | 数组/Map |
| 幂等键 | `Map` |

### 13.4 校验与错误

模拟后端实现了与正式后端一致的校验逻辑：
- 字段必填校验（`required`）。
- 数组非空校验（`requireNonEmptyArray`）。
- 幂等键校验（`requireIdempotency`）。
- 版本冲突校验（`checkVersion`）。
- 状态机校验（如任务只能从 `PENDING` 开始）。
- 时间范围校验（`validateDateRange`）。
- 统一错误返回 `ApiErrorEnvelope`。

---

## 14. 测试策略

### 14.1 测试命令

| 命令 | 作用 |
|---|---|
| `npm run typecheck` | Vue TypeScript 类型检查 |
| `npm run build` | 生产构建 |
| `npm run test:api` | 接口路径覆盖测试（`scripts/test-all-frontend-apis.mjs`） |
| `npm run test:contract` | 字段、错误、边界测试（`scripts/test-contract-edge-cases.mjs`） |
| `npm run test:frontend` | 类型检查 + 构建 + API 测试 + 契约测试 |

### 14.2 测试覆盖重点

- 全部接口路由是否被 mock 后端实现。
- 统一响应结构 `ApiEnvelope` 是否正确。
- 401 刷新机制。
- `If-Match` 版本冲突。
- `Idempotency-Key` 幂等冲突。
- 字段级异常（如 progress 越界、时间范围无效）。
- HTTP 204 处理。
- SSE 事件解析与恢复。

---

## 15. 安全设计

| 项目 | 说明 |
|---|---|
| Token 存储 | 仅 `sessionStorage`，关闭标签页即失效 |
| 权限控制 | 前端根据后端返回的角色控制入口可见性，后端仍必须再次鉴权 |
| 幂等性 | 创建/执行/批量接口自动携带 `Idempotency-Key` |
| 乐观锁 | 更新接口自动携带 `If-Match` |
| 敏感信息 | 密钥、密码等仅由后端返回掩码，前端不缓存或回显明文 |
| 不直连算法 | 浏览器只访问 Java Gateway，不暴露 Hermes |

---

## 16. 性能与体验设计

| 项目 | 说明 |
|---|---|
| 懒加载 | 路由页面使用 `() => import('@/views/...')` 动态导入 |
| 请求超时 | 默认 20s，刷新 token 15s |
| 错误提示 | 统一通过 `ElMessage` 展示后端返回 message |
| 加载态 | 登录、计划执行、SSE 运行均有 loading 状态 |
| 响应式 | ECharts 监听窗口 resize 自动重绘 |
| 页面滚动 | 计划页底部 sticky 操作栏保持常驻 |

---

## 17. 已知限制与演进方向

### 17.1 当前限制

| 限制 | 说明 |
|---|---|
| 状态不持久化 | 刷新页面后需重新登录或重新生成计划，仅用于验证 |
| 数据为模拟数据 | 所有数据在 Node 内存中，重启后恢复种子状态 |
| 微信扫码为模拟 | 仅生成二维码图片和轮询状态，未真正对接微信服务 |
| 角色权限简单 | 角色固定为 SUPER_ADMIN/ADMIN/USER，权限矩阵由后端定义 |
| 移动端未适配 | 当前为 PC 管理后台风格，未做响应式移动端适配 |

### 17.2 演进方向

| 方向 | 建议 |
|---|---|
| 接入正式后端 | 保持接口契约不变，替换 Vite proxy 目标 |
| 真实算法链路 | 由 Java Gateway 对接真实 Hermes/算法服务 |
| 持久化存储 | 正式后端引入数据库和缓存，前端仍不持久化业务数据 |
| 响应式适配 | 为日程看板、对话查询等页面补充移动端布局 |
| 测试增强 | 引入 Vitest/Playwright 进行组件测试和 E2E 测试 |
| 管理端完善 | 增加图表联动、导出下载、审计筛选等高级功能 |

---

## 18. 附录

### 18.1 相关文档

- `docs/FRONTEND_BACKEND_API.md`：前端与 Java 后端接口对接文档
- `docs/FRONTEND_HERMES_AGENT_INTEGRATION.md`：前端与 Agent 集成文档
- `README.md`：项目运行说明
- `FEATURE_MATRIX.md`：v4.0 功能实现映射

### 18.2 环境要求

- Node.js 20+
- npm 10+

### 18.3 常用命令速查

```bash
# 同时启动前端 + 模拟后端
npm run dev:mock

# 仅启动前端
npm run dev

# 仅启动模拟后端
npm run mock:server

# 完整前端检查
npm run test:frontend

# 构建
npm run build
```

