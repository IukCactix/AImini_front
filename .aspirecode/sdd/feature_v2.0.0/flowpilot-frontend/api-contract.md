# FlowPilot 前端接口契约说明书（API Contract）

> **文档定位**：前端消费视角的 API 契约说明书，供 `src/api/*.ts` 和 `src/types/index.ts` 实现。Node.js 模拟后端与正式 Java 后端共用同一契约。
> 
> **版本**：feature_v2.0.0
> **适用范围**：FlowPilot 前端（Vue 3 + TypeScript + Axios）
> **调用方向**：Browser / Vue → `/api/v1/*`
> **重要约束**：浏览器不直接连接算法服务，所有 Agent 交互通过后端 `/api/v1/agent/*` 接口。
> **对应代码**：`src/api/*.ts`、`src/types/index.ts`

---

## 1. API 概览

### 1.1 前端 API 模块拆分

| 模块 | 文件 | 覆盖业务域 | 接口操作数 |
|------|------|------------|------------|
| auth | `src/api/auth.ts` | 登录、刷新、登出、当前用户、微信扫码、改密码 | 8 |
| agent | `src/api/agent.ts` | Agent 会话、Run、SSE、事件补拉、取消、反馈 | 8 |
| plans | `src/api/plans.ts` | 计划草案读取、编辑、校验、执行、放弃 | 5 |
| proposals | `src/api/proposals.ts` | 对话变更提案 | 3 |
| reminders | `src/api/reminders.ts` | 提醒、通知、投递历史、可用渠道 | 7 |
| reports | `src/api/reports.ts` | 复盘报告 | 3 |
| user | `src/api/user.ts` | 用户资料、偏好 | 4 |
| dashboard | `src/api/tasks.ts`（与 tasks 同文件） | 看板统计与日历数据 | 2 |
| tasks | `src/api/tasks.ts` | 任务 CRUD、进度、批量、操作轨迹 | 12 |
| admin | `src/api/admin.ts` | 管理端：用户权限、Agent 配置、日志、渠道、指标 | 19 |

**合计约 71 个接口操作**。

### 1.2 接口路径统一规则

- 所有接口前缀：`/api/v1`（由 `src/api/http.ts` 的 `baseURL` 统一配置）
- 所有 ID 路径参数：字符串（如 `task_id`、`plan_id`、`run_id`）
- 所有 JSON 字段命名：`snake_case`
- 时间格式：ISO 8601 带时区偏移，如 `2026-07-17T14:00:00+08:00`
- 动作接口使用冒号后缀：`:execute`、`:validate`、`:reject`、`:cancel`、`:batch-complete`、`:batch-delete`、`:read`、`:postpone`、`:start`、`:complete`、`:generate`、`:export`、`:test`、`:verify`、`:publish`、`:rollback` 等

---

## 2. 通用约定

### 2.1 统一响应信封

```ts
export interface ApiEnvelope<T> {
  code: 'OK' | string
  message: string
  data: T
  trace_id: string
}
```

- `code === 'OK'` 表示业务成功；HTTP 状态码表达协议结果。
- HTTP 204 响应不解析 JSON，返回 `undefined`。
- 错误响应使用 `ApiErrorEnvelope`：

```ts
export interface ApiErrorDetail {
  field?: string
  reason: string
  resource_id?: string
  conflict_id?: string
}

export interface ApiErrorEnvelope {
  code: string
  message: string
  details?: ApiErrorDetail[]
  trace_id?: string
}
```

### 2.2 请求头规则

| 头名称 | 必填 | 说明 | 前端处理 |
|--------|------|------|----------|
| Authorization | 除登录、注册、刷新等公开接口外 | `Bearer <access_token>` | 由 `http.ts` 拦截器自动附加 |
| Content-Type | 是（JSON 请求） | `application/json` | Axios 默认 |
| X-Request-Id | 是 | 每次请求唯一 UUID | 由 `http.ts` 拦截器自动生成 |
| Idempotency-Key | 创建/执行/批量/注册 | UUID | 由 `idempotencyHeaders()` 生成 |
| If-Match | 更新/执行/校验/删除 | `"<version>"` | 由 `versionHeaders(version)` 生成 |
| Last-Event-ID | SSE 恢复 | 最后事件 ID | SSE 重连时传入 |

### 2.3 游标分页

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

## 3. 错误码总表

| HTTP | 错误码 | 说明 | 前端处理 |
|------|--------|------|----------|
| 400 | `VALIDATION_ERROR` | 字段或业务规则校验失败 | 按字段或 message 提示 |
| 400 | `DEPENDENCY_CYCLE` | 任务依赖成环 | 展示后端 message |
| 400 | `CONFLICT_NOT_RESOLVED` | 存在不可忽略或未处理的冲突 | 阻止校验/执行，提示处理冲突 |
| 401 | `AUTH_REQUIRED` | 未登录或令牌失效 | 尝试刷新，失败跳转登录 |
| 403 | `PERMISSION_DENIED` | 无功能权限 | 提示无权限，跳转 `/calendar` |
| 403 | `DATA_SCOPE_DENIED` | 超出组织或数据范围 | 提示无权限 |
| 403 | `SUPER_ADMIN_REQUIRED` | 仅超级管理员可操作 | 提示无权限 |
| 404 | `RESOURCE_NOT_FOUND` | 资源不存在或对当前用户不可见 | 提示资源不存在或已删除 |
| 409 | `VERSION_CONFLICT` | 乐观锁冲突 | 刷新最新资源，不覆盖后端新数据 |
| 409 | `IDEMPOTENCY_CONFLICT` | 同一幂等键对应不同请求体 | 提示不能重复提交不同请求 |
| 409 | `SUPER_ADMIN_SINGLETON_VIOLATION` | 操作会导致超管数量不为 1 | 提示后端限制 |
| 409 | `INVALID_STATE_TRANSITION` | 状态流转非法 | 提示当前状态不允许 |
| 410 | `PLAN_EXPIRED` | 计划已过期 | 提示过期，引导重新生成 |
| 422 | `ALGORITHM_OUTPUT_INVALID` | 算法输出不符合 Schema | 展示后端 message |
| 429 | `RATE_LIMITED` | 触发限流 | 提示稍后重试 |
| 502 | `ALGORITHM_UNAVAILABLE` | 算法服务不可用 | 提示后端 message |
| 504 | `ALGORITHM_TIMEOUT` | 算法处理超时 | 提示后端 message |
| 500 | `INTERNAL_ERROR` | 未分类服务错误 | 提示系统繁忙 |

---

## 4. SSE 事件协议与断线恢复

### 4.1 SSE 请求

```http
POST /api/v1/agent/sessions/{session_id}/messages:stream
Authorization: Bearer <access_token>
Content-Type: application/json
X-Request-Id: <uuid>
Last-Event-ID: evt_000020   # 恢复时可选
Accept: text/event-stream

{
  "message": "帮我安排下周五前完成新人培训汇报",
  "client_message_id": "<uuid>",
  "intent_hint": "TASK_PLAN"  // 可选
}
```

### 4.2 公共事件类型

| 事件类型 | 含义 | 前端处理 |
|----------|------|----------|
| `run.started` | Run 开始 | 保存 `run_id`，进入 loading |
| `run.status` | 阶段状态更新 | 更新阶段文案 |
| `text.delta` | 流式文本增量 | 追加到 `streamText` |
| `intent.parsed` | 意图解析结果 | 保存意图，按类型分流 |
| `clarification.required` | 需要用户补充信息 | 展示问题列表 |
| `plan.ready` | 计划草案已生成 | 打开计划草案编辑 |
| `action.proposed` | 对话写操作提案 | 展示变更前后对比卡片 |
| `report.ready` | 复盘报告已生成 | 跳转 `/reports` |
| `run.completed` | Run 完成 | 结束 loading，追加最终文本 |
| `run.failed` | Run 失败 | 展示错误码和是否可重试 |
| `heartbeat` | 心跳 | 维持连接，不展示 |

### 4.3 事件结构

```ts
export interface SseEvent<T = Record<string, unknown>> {
  event_id: string
  run_id: string
  session_id: string
  sequence: number
  occurred_at: string
  intent_hint?: IntentType | null
  payload: T
}
```

### 4.4 断线恢复

- 前端记录本次页面内存中的最后 `event_id`（`workspace.lastEventId`）。
- 网络恢复后调用：`GET /api/v1/agent/runs/{run_id}/events?after_event_id=...`。
- Run 仍在继续时，可以重新建立 SSE 并传 `Last-Event-ID`。
- 页面刷新后通过会话和 Run 查询恢复；前端不使用 localStorage 保存业务运行数据。

---

## 5. API 模块详细契约

### 5.1 auth 模块（`src/api/auth.ts`）

| 接口 | 方法 | 路径 | 说明 |
|------|------|------|------|
| login | POST | `/auth/login` | 用户名密码登录 |
| register | POST | `/auth/register` | 账号注册 |
| refresh | POST | `/auth/refresh` | 刷新访问令牌 |
| logout | POST | `/auth/logout` | 注销 |
| me | GET | `/auth/me` | 当前用户、角色、权限、组织范围 |
| changePassword | POST | `/auth/password` | 修改本人密码 |
| createWechatChallenge | POST | `/auth/wechat/challenges` | 创建微信扫码挑战 |
| getWechatChallenge | GET | `/auth/wechat/challenges/{id}` | 轮询扫码状态（silent） |
| verifyWechatChallenge | POST | `/auth/wechat/challenges/{id}/verify` | 验证码登录 |

- `login` / `register` / `verifyWechatChallenge` 响应：`LoginData`（`access_token`, `expires_in`, `refresh_token`, `user`）
- `refresh` 响应：`Pick<LoginData, 'access_token' | 'expires_in' | 'refresh_token'>`
- `me` 响应：`CurrentUser`（`id`, `display_name`, `role`, `permissions`, `data_scope`, `org_id`, `timezone`）
- `changePassword` 响应：HTTP 204
- `createWechatChallenge` 响应：`WechatChallengeCreate`（`challenge_id`, `qr_code_url`, `expires_at`）
- `getWechatChallenge` 响应：`WechatChallengeState`（`status`, `expires_at`），`status` 枚举：`PENDING` / `SCANNED` / `CONFIRMED` / `EXPIRED`
- **假设**：微信扫码固定静态图片。当前实现为模拟后端生成 challenge 并轮询状态，未真正对接微信服务。生产切换需替换为真实微信服务，使用 `qr_code_url` 动态渲染。

### 5.2 agent 模块（`src/api/agent.ts`）

| 接口 | 方法 | 路径 | 说明 |
|------|------|------|------|
| createSession | POST | `/agent/sessions` | 创建会话 |
| listSessions | GET | `/agent/sessions` | 会话列表 |
| getSession | GET | `/agent/sessions/{id}` | 会话详情（含 `recent_run_ids`） |
| getRun | GET | `/agent/runs/{id}` | 查询运行终态 |
| getRunEvents | GET | `/agent/runs/{id}/events` | 断线补拉事件 |
| cancelRun | POST | `/agent/runs/{id}/cancel` | 尽力取消运行 |
| feedback | POST | `/agent/feedback` | 提交评价或反馈 |
| streamAgentMessage | POST | `/agent/sessions/{id}/messages:stream` | 发送消息并接收 SSE（独立函数） |

- `createSession` 请求：`{ scene: AgentScene }`，默认 `TASK_ASSISTANT`
- `createSession` / `listSessions` / `getSession` 响应：`AgentSession` / `CursorPage<AgentSession>` / `AgentSession & { recent_run_ids: string[] }`
- `getRun` 响应：`AgentRun`
- `getRunEvents` 响应：`CursorPage<StoredSseEvent>`
- `cancelRun` 响应：`{ run_id: string; status: AgentRunStatus }`
- `feedback` 响应：HTTP 204
- `streamAgentMessage` 请求：`{ message: string, client_message_id: string, intent_hint?: IntentType | null }`

### 5.3 plans 模块（`src/api/plans.ts`）

| 接口 | 方法 | 路径 | 说明 |
|------|------|------|------|
| get | GET | `/plans/{id}` | 读取后端草案 |
| update | PATCH | `/plans/{id}` | 编辑草案、冲突处理 |
| validate | POST | `/plans/{id}:validate` | 后端确定性校验，冻结为 READY |
| execute | POST | `/plans/{id}:execute` | 原子创建任务、时间块、提醒 |
| reject | POST | `/plans/{id}:reject` | 放弃草案 |

- `update` 请求头：`If-Match: "<version>"`
- `update` 请求体：`PlanUpdateRequest`（`items: PlanItem[]`, `conflict_resolutions: PlanConflictResolutionRequest[]`）
- `validate` 请求头：`If-Match: "<version>"`
- `validate` 响应：`PlanValidationResult`（`id`, `status: 'READY'`, `version`, `content_hash`, `conflicts`, `summary`）
- `execute` 请求头：`If-Match` + `Idempotency-Key`
- `execute` 请求体：`{ content_hash: string, acknowledged: true }`
- `execute` 响应：`PlanExecutionResult`（`plan_id`, `status: 'EXECUTED'`, `created_task_ids`, `created_schedule_block_ids`, `created_reminder_ids`）
- `reject` 请求体：可选 `{ reason?: string }`
- **约束**：前端不能自行构造或绕过 `content_hash`。

### 5.4 proposals 模块（`src/api/proposals.ts`）

| 接口 | 方法 | 路径 | 说明 |
|------|------|------|------|
| get | GET | `/action-proposals/{id}` | 读取提案详情 |
| execute | POST | `/action-proposals/{id}:execute` | 确认执行提案 |
| reject | POST | `/action-proposals/{id}:reject` | 拒绝提案 |

- `execute` 请求头：`Idempotency-Key`
- `execute` 响应：`ProposalExecutionResult`（`proposal_id`, `status: 'EXECUTED'`, `target_id`, `target_version`）
- `reject` 请求体：可选 `{ reason?: string }`
- `reject` 响应：`ProposalRejectResult`（`proposal_id`, `status: 'REJECTED'`）

### 5.5 tasks 模块（`src/api/tasks.ts`）

`dashboard` 与 `tasks` 共用 `src/api/tasks.ts` 文件。

| 接口 | 方法 | 路径 | 说明 |
|------|------|------|------|
| dashboard.overview | GET | `/dashboard/overview` | 总数、待开始、进行中、完成、逾期统计 |
| dashboard.calendar | GET | `/dashboard/calendar` | 日/周/月看板 |
| tasks.list | GET | `/tasks` | 查询任务列表 |
| tasks.create | POST | `/tasks` | 手工创建任务 |
| tasks.get | GET | `/tasks/{id}` | 任务详情 |
| tasks.update | PATCH | `/tasks/{id}` | 基础字段更新 |
| tasks.updateSchedule | PATCH | `/tasks/{id}/schedule` | 调整计划时间 |
| tasks.updateCalendar | PATCH | `/tasks/{id}/calendar` | 日历视图下一站式更新 |
| tasks.updateProgress | PATCH | `/tasks/{id}/progress` | 更新进度 |
| tasks.start | POST | `/tasks/{id}:start` | 开始任务 |
| tasks.complete | POST | `/tasks/{id}:complete` | 完成任务 |
| tasks.postpone | POST | `/tasks/{id}:postpone` | 延期任务 |
| tasks.remove | DELETE | `/tasks/{id}` | 软删除任务（取消任务） |
| tasks.activities | GET | `/tasks/{id}/activities` | 操作轨迹 |
| tasks.batchComplete | POST | `/tasks:batch-complete` | 批量完成 |
| tasks.batchDelete | POST | `/tasks:batch-delete` | 批量软删除 |

- `dashboard.calendar` 查询参数：`{ view: CalendarView, date: string }`
- `tasks.create` 请求头：`Idempotency-Key`，请求体：`TaskCreateRequest`
- `tasks.update` / `updateSchedule` / `updateCalendar` / `updateProgress` / `remove` 请求头：`If-Match: "<version>"`
- `tasks.complete` 请求体：可选 `{ actual_minutes?: number }`
- `tasks.postpone` 请求体：`TaskPostponeRequest`（`new_planned_start_at`, `new_planned_end_at`, `reason`）
- `tasks.batchComplete` / `tasks.batchDelete` 请求头：`Idempotency-Key`，请求体：`{ task_ids: string[] }`
- `tasks.batchComplete` / `tasks.batchDelete` 响应：`BatchCommandResult`（`succeeded_ids`, `failed[]`）
- 任务取消在前端调用 `DELETE /tasks/{id}`，任务状态最终呈现为 `CANCELLED`；契约不存在单独的取消接口。

### 5.6 reminders 模块（`src/api/reminders.ts`）

| 接口 | 方法 | 路径 | 说明 |
|------|------|------|------|
| list | GET | `/reminders` | 提醒规则列表 |
| createOptions | GET | `/reminders/create-options` | 创建提醒前的可选任务 |
| create | POST | `/reminders` | 创建提醒 |
| update | PATCH | `/reminders/{id}` | 编辑提醒 |
| remove | DELETE | `/reminders/{id}` | 删除提醒 |
| notifications | GET | `/notifications` | 站内通知列表 |
| markRead | POST | `/notifications/{id}:read` | 标记已读 |
| deliveries | GET | `/notification-deliveries` | 发送历史 |
| availableChannels | GET | `/user/available-channels` | 可用提醒渠道 |

- `create` 请求头：`Idempotency-Key`，请求体：`{ task_id: string, lead_minutes: number, channels: ReminderChannel[] }`
- `update` 请求头：`If-Match: "<version>"`，请求体：`{ lead_minutes?: number, channels?: ReminderChannel[] }`
- `createOptions` 响应：`ReminderCreateOptions`（`tasks: Task[]`）
- 前端 UI 过滤 `EMAIL` 渠道，不展示不可用的渠道。

### 5.7 reports 模块（`src/api/reports.ts`）

| 接口 | 方法 | 路径 | 说明 |
|------|------|------|------|
| generate | POST | `/reports:generate` | 生成报告 |
| list | GET | `/reports` | 报告列表 |
| get | GET | `/reports/{id}` | 报告详情 |

- `generate` 请求头：`Idempotency-Key`，请求体：`ReportGenerateRequest`（`period: 'WEEKLY' | 'MONTHLY'`, `start_date`, `end_date`）
- `generate` 响应：`{ report_id: string, status: 'PENDING' }`
- 首版不支持 `CUSTOM` 周期。

### 5.8 user 模块（`src/api/user.ts`）

| 接口 | 方法 | 路径 | 说明 |
|------|------|------|------|
| profile | GET | `/user/profile` | 个人资料 |
| updateProfile | PATCH | `/user/profile` | 更新个人资料 |
| preferences | GET | `/user/preferences` | 工作偏好 |
| updatePreferences | PUT | `/user/preferences` | 更新工作偏好 |

- `updateProfile` 请求体：`Partial<Pick<UserProfile, 'display_name' | 'avatar_url' | 'timezone'>>`
- `updatePreferences` 请求体：`UserPreferences`（`work_days`, `work_start_time`, `work_end_time`, `default_lead_minutes`, `preferred_channels`）
- 偏好渠道不包含 `EMAIL`。

### 5.9 admin 模块（`src/api/admin.ts`）

| 接口 | 方法 | 路径 | 说明 |
|------|------|------|------|
| admins | GET | `/admin/admins` | 管理员列表 |
| promoteAdmin | POST | `/admin/admins` | 提升用户为管理员 |
| updateAdminScopes | PATCH | `/admin/admins/{id}/scopes` | 更新管理员组织范围 |
| demoteAdmin | DELETE | `/admin/admins/{id}` | 降级管理员 |
| transferSuperAdmin | POST | `/admin/super-admin:transfer` | 超级管理员转移 |
| roles | GET | `/admin/roles` | 角色列表 |
| updateRolePermissions | PUT | `/admin/roles/{code}/permissions` | 更新角色权限 |
| users | GET | `/admin/users` | 用户列表 |
| createUser | POST | `/admin/users` | 创建用户 |
| user | GET | `/admin/users/{id}` | 用户详情 |
| updateUser | PATCH | `/admin/users/{id}` | 更新用户 |
| updateUserStatus | PATCH | `/admin/users/{id}/status` | 启用/禁用用户 |
| organizations | GET | `/admin/organizations` | 组织树 |
| createOrganization | POST | `/admin/organizations` | 创建组织 |
| updateOrganization | PATCH | `/admin/organizations/{id}` | 更新组织 |
| deleteOrganization | DELETE | `/admin/organizations/{id}` | 删除组织 |
| agents | GET | `/admin/agents` | Agent 列表 |
| setAgentStatus | PATCH | `/admin/agents/{id}/status` | 启停 Agent |
| prompts | GET | `/admin/prompts` | Prompt 模板列表 |
| createPrompt | POST | `/admin/prompts` | 创建 Prompt 模板 |
| createPromptVersion | POST | `/admin/prompts/{id}/versions` | 创建新版本 |
| promptVersion | GET | `/admin/prompts/{id}/versions/{version}` | 读取版本 |
| testPrompt | POST | `/admin/prompts/{id}:test` | 测试 Prompt |
| publishPrompt | POST | `/admin/prompts/{id}/versions/{version}:publish` | 发布版本 |
| rollbackPrompt | POST | `/admin/prompts/{id}/versions/{version}:rollback` | 回滚版本 |
| tools | GET | `/admin/tools` | 工具列表 |
| updateTool | PATCH | `/admin/tools/{id}` | 更新工具配置 |
| strategy | GET | `/admin/strategies/current` | 读取全局策略 |
| updateStrategy | PUT | `/admin/strategies/current` | 更新全局策略 |
| auditLogs | GET | `/admin/audit-logs` | 审计日志 |
| exportAuditLogs | POST | `/admin/audit-logs:export` | 导出审计日志 |
| agentRuns | GET | `/admin/agent-runs` | Agent Run 列表 |
| agentRun | GET | `/admin/agent-runs/{id}` | Run 详情（含事件） |
| exportAgentRuns | POST | `/admin/agent-runs:export` | 导出 Run |
| notificationChannels | GET | `/admin/notification-channels` | 通知渠道配置 |
| updateNotificationChannel | PATCH | `/admin/notification-channels/{code}` | 更新渠道配置 |
| testNotificationChannel | POST | `/admin/notification-channels/{code}:test` | 测试渠道 |
| messageTemplates | GET | `/admin/message-templates` | 消息模板列表 |
| createMessageTemplate | POST | `/admin/message-templates` | 创建模板 |
| updateMessageTemplate | PATCH | `/admin/message-templates/{id}` | 更新模板 |
| metricsSummary | GET | `/admin/metrics/summary` | 指标总览 |
| metricsTrends | GET | `/admin/metrics/trends` | 指标趋势 |
| interventions | GET | `/admin/metrics/interventions` | 人工干预记录 |

- `promoteAdmin` 请求头：`Idempotency-Key`，请求体：`{ user_id: string, org_ids: string[] }`
- `transferSuperAdmin` 请求头：`Idempotency-Key`，请求体：`{ target_admin_user_id: string, current_password: string, reason: string }`
- `transferSuperAdmin` 响应：`SuperAdminTransferResult`（`previous_super_admin_id`, `new_super_admin_id`, `previous_role`, `new_role`, `sessions_revoked`, `reauthentication_required`）
- 渠道/模板列表 UI 过滤 `EMAIL`；`app_secret` 只写不回显。

---

## 6. 与后端联调时的关键对齐点

1. **类型一致性**：`src/types/index.ts` 必须与后端接口契约返回的字段完全一致；字段新增/变更需同步更新。
2. **响应信封**：后端必须返回 `code/message/data/trace_id` 结构；HTTP 204 无响应体。
3. **请求头**：后端必须正确校验 `Authorization`、`X-Request-Id`、`Idempotency-Key`、`If-Match` 的语义。
4. **SSE 协议**：后端必须按 `event: name` 格式发送事件，事件 payload 与 `SseEvent` 结构兼容。
5. **错误码**：后端返回的错误码应尽量使用第 3 章总表中的标准码，避免前端需要特殊处理自定义错误码。

---

## 7. 前端实现约束

1. 所有 API 调用必须通过 `src/api/*.ts` 模块函数，视图组件不直接使用 `axios`/`fetch`。
2. 写操作（创建、更新、执行、批量命令）必须正确携带对应头部；前端不得吞掉或伪造这些头。
3. 写操作成功后，本地状态应以后端返回值为准整体替换，避免本地状态漂移。
4. 列表类页面在 `onMounted` 时主动拉取最新数据，不做跨页面缓存复用。
5. 微信扫码固定图片为当前阶段模拟实现，生产环境上线前必须替换为后端动态下发的 `qr_code_url`。
