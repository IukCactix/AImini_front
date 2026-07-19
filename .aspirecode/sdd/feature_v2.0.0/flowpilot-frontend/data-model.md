# FlowPilot 前端数据模型（Data Model）

> **文档定位**：本文档从**纯前端视角**描述数据模型，仅包含 TypeScript 类型定义、Pinia 状态设计、页面级状态与数据流。不包含任何后端数据库表、索引、DDL、ER 图或持久化设计。
> 
> **适用范围**：FlowPilot 前端 v2.0（Vue 3 + TypeScript + Pinia）
> **版本**：feature_v2.0.0
> **创建日期**：2026-07-19
> **对应代码**：`src/types/index.ts`、`src/stores/auth.ts`、`src/stores/workspace.ts`、`src/api/http.ts`

---

## 1. 设计原则

1. **前端不持久化业务数据**：业务数据（任务、计划、提醒、报告等）全部来自后端 API，页面级 `ref` 随路由切换重新拉取。唯一允许的前端存储是 `sessionStorage` 中的 Access/Refresh Token。
2. **契约层先行**：`src/types/index.ts` 是整个前端类型的事实来源，所有 API 函数和页面组件都基于它做编译期约束。
3. **状态层极薄**：仅保留两个 Pinia store：`auth`（当前登录用户与认证态）和 `workspace`（智能对话→计划确认链路的易失 UI 上下文）。
4. **无全局实体缓存**：不引入类似 Vuex ORM 的规范化缓存，各页面独立拉取数据，避免缓存不一致。

---

## 2. TypeScript 类型定义（src/types/index.ts）

### 2.1 通用类型

| 类型 | 说明 | 对应后端契约 |
|------|------|--------------|
| `ApiEnvelope<T>` | 统一响应信封 | 通用 |
| `ApiErrorDetail` | 错误详情字段 | 通用 |
| `ApiErrorEnvelope` | 错误响应信封 | 通用 |
| `CursorPage<T>` | 游标分页结果 | 通用 |
| `CursorQuery` | 游标分页查询参数 | 通用 |
| `DataScope` | 当前用户数据范围 | `CurrentUser.data_scope` |

### 2.2 认证相关类型

| 类型 | 说明 |
|------|------|
| `RoleCode` | `'SUPER_ADMIN' \| 'ADMIN' \| 'USER'` |
| `CurrentUser` | 当前登录用户：`id`, `display_name`, `role`, `permissions`, `data_scope`, `org_id`, `timezone` |
| `LoginData` | 登录响应：`access_token`, `expires_in`, `refresh_token`, `user` |
| `RegisterRequest` | 注册请求体：`username`, `password`, `display_name`, `email?`, `timezone?` |
| `WechatChallengeCreate` | 微信挑战创建：`challenge_id`, `qr_code_url`, `expires_at` |
| `WechatChallengeState` | 微信挑战状态：`status`, `expires_at` |

### 2.3 任务与计划类型

| 类型 | 说明 |
|------|------|
| `TaskStatus` | `'PENDING' \| 'IN_PROGRESS' \| 'DONE' \| 'CANCELLED'` |
| `Priority` | `'HIGH' \| 'MEDIUM' \| 'LOW'` |
| `Visibility` | `'PRIVATE' \| 'ORG' \| 'PUBLIC'` |
| `PlanStatus` | `'DRAFT' \| 'READY' \| 'EXECUTING' \| 'EXECUTED' \| 'FAILED' \| 'REJECTED' \| 'EXPIRED'` |
| `Task` | 任务实体，含 `version` 乐观锁字段 |
| `TaskQuery` / `TaskCreateRequest` / `TaskUpdateRequest` / `TaskScheduleRequest` / `TaskCalendarUpdateRequest` / `TaskProgressRequest` / `TaskPostponeRequest` | 任务相关请求体 |
| `Plan` / `PlanItem` / `PlanConflict` / `PlanSummary` / `PlanUpdateRequest` / `PlanValidationResult` / `PlanExecutionResult` | 计划与计划项 |
| `ActionProposal` / `ProposalExecutionResult` / `ProposalRejectResult` | 变更提案 |
| `BatchCommandResult` | 批量操作结果：`succeeded_ids`, `failed[]` |
| `CalendarData` / `CalendarDay` / `CalendarTaskSummary` / `DashboardOverview` | 日历与看板 |
| `ActivityLog` / `ActivityAction` / `OperatorType` | 任务操作轨迹 |

### 2.4 Agent 与 SSE 类型

| 类型 | 说明 |
|------|------|
| `AgentSession` / `AgentSessionQuery` | 会话 |
| `AgentRun` / `AgentRunStatus` / `AgentRunQuery` / `AdminAgentRun` / `AgentRunDetail` | 运行与状态 |
| `SseEvent<T>` / `StoredSseEvent<T>` | SSE 事件结构 |
| `IntentType` / `IntentParsedPayload` / `ClarificationPayload` / `PlanReadyPayload` / `ActionProposedPayload` / `ReportReadyPayload` / `RunFailedPayload` | SSE 事件 payload |
| `FeedbackRating` | 反馈评分 |
| `AgentScene` / `SessionStatus` | 会话场景与状态 |

### 2.5 提醒、通知、报告

| 类型 | 说明 |
|------|------|
| `Reminder` / `ReminderStatus` / `ReminderQuery` / `ReminderCreateOptions` | 提醒规则 |
| `ReminderChannel` | `'IN_APP' \| 'WECHAT_OFFICIAL_ACCOUNT' \| 'EMAIL'`（UI 过滤 EMAIL） |
| `NotificationItem` / `NotificationType` / `RelatedResourceType` / `NotificationQuery` | 站内通知 |
| `NotificationDelivery` / `DeliveryStatus` / `DeliveryQuery` | 投递历史 |
| `AvailableChannel` | 可用渠道 |
| `Report` / `ReportStatus` / `ReportPeriod` / `ReportMetrics` / `ReportQuery` / `ReportGenerateRequest` | 复盘报告 |
| `UserProfile` / `UserPreferences` | 个人资料与偏好 |

### 2.6 管理端类型

| 类型 | 说明 |
|------|------|
| `AdminUser` / `AdminAccount` / `AdminListQuery` | 用户管理 |
| `RoleDefinition` | 角色定义 |
| `OrganizationNode` | 组织树 |
| `AdminAgent` / `EnabledStatus` | Agent 配置 |
| `PromptTemplate` / `PromptVersion` / `PromptVersionStatus` / `PromptQuery` | Prompt 模板与版本 |
| `AgentTool` | 工具配置 |
| `Strategy` | 全局策略 |
| `AuditLog` / `AuditLogQuery` | 审计日志 |
| `NotificationChannelConfig` | 通知渠道配置 |
| `MessageTemplate` / `MessageTemplateQuery` | 消息模板 |
| `MetricsSummary` / `MetricsSummaryQuery` / `MetricsTrendPoint` / `InterventionRecord` / `InterventionQuery` | 效果评估 |
| `ExportJob` / `ExportStatus` | 导出任务 |
| `SuperAdminTransferResult` | 超管转移结果 |

> 完整字段定义以 `src/types/index.ts` 为准。本文档不复制全部字段，仅做索引与说明。

---

## 3. Pinia Store 状态设计

### 3.1 `stores/auth.ts` — 认证态

```ts
const user = ref<CurrentUser | null>(null)        // 当前用户
const loading = ref(false)                         // 登录/注册操作 loading
const initialized = ref(false)                     // 是否已尝试加载当前用户

const authenticated = computed(() => !!user.value && !!tokenStore.access())
const isAdmin = computed(() => user.value?.role === 'ADMIN' || user.value?.role === 'SUPER_ADMIN')
const isSuperAdmin = computed(() => user.value?.role === 'SUPER_ADMIN')
```

**Actions**：`login`、`register`、`loginByWechat`、`loadMe`、`logout`

**Token 本体**：不放在 Pinia 中，单独放在 `src/api/http.ts` 的 `tokenStore`（基于 `sessionStorage`），便于 axios 拦截器独立读取。

### 3.2 `stores/workspace.ts` — 易失 UI 上下文

```ts
const activeSession = ref<AgentSession | null>(null)   // 当前 Agent 会话
const activeRunId = ref('')                            // 当前 Run ID
const activePlanId = ref('')                           // 当前计划草案 ID
const lastEventId = ref('')                            // SSE 最后事件 ID（用于断线恢复）
const originalText = ref('')                           // 用户原始输入
const intent = ref<IntentParsedPayload | null>(null)   // 解析后的意图
const plan = ref<Plan | null>(null)                    // 当前计划草案
```

**Actions**：`clearPlan()`、`reset()`

**设计约束**：
- 该 store 仅保存当前浏览器会话生命周期中的 UI 上下文
- 刷新页面或关闭标签页即丢失，符合"不持久化业务数据"原则
- 业务事实始终以后端最新状态为准

---

## 4. 页面级状态与数据流

### 4.1 数据流总览

```
View 组件
   │ 调用
   ▼
api/*.ts 具名函数（如 tasksApi.list(...)）
   │ 内部调用
   ▼
request<T>()（src/api/http.ts）
   │ 经由
   ▼
axios 实例（拦截器：注入 Authorization / X-Request-Id）
   │
   ▼
HTTP 请求 → 后端 / Node 模拟后端
   │
   ▼
axios 响应拦截器：
   - 200/201/202 → 校验 ApiEnvelope → 返回 data.data
   - 204 → 返回 undefined
   - 401 + 有 refresh_token + 未重试过 → 静默刷新 → 重放原请求
   - 其他错误 → 非 silent 时 ElMessage.error(message) → reject
   │
   ▼
View 组件更新本地 ref（或写入 Pinia 少量共享上下文）→ 触发重渲染
```

### 4.2 典型页面级状态

| 页面 | 核心本地 ref |
|------|--------------|
| `LoginView` | `tab`, `loginForm`, `registerForm`, `challenge`, `verifyCode` |
| `IntentView` | `conversation`, `text`, `running`, `streamText`, `questions`, `proposal`, `planDraft` |
| `PlanView` | `plan`, `editingItem`, `editingReminder` |
| `CalendarView` | `overview`, `calendarData`, `tasks`, `filters`, `editingTask` |
| `ProgressView` | `stats`, `tasks`, `selectedIds` |
| `TaskDetailView` | `task`, `progressForm`, `postponeForm`, `activities` |
| `RemindersView` | `reminders`, `notifications`, `deliveries`, `channels`, `taskOptions` |
| `ReportsView` | `period`, `range`, `reports`, `detail` |
| `ProfileView` | `profile`, `preferences`, `passwordForm` |
| `UsersView` / `AgentsView` / `TracesView` / `NotificationsView` / `MetricsView` | 对应管理端列表与详情 ref |

### 4.3 SSE 数据流

- `src/api/agent.ts` 中的 `streamAgentMessage` 使用 `@microsoft/fetch-event-source`
- 手工设置 `Authorization`、`X-Request-Id`、可选 `Last-Event-ID`
- 事件到达时按 `event` 名称分发到 `onEvent` 回调
- 由调用方（`IntentView.vue`）决定如何更新本地状态与 `workspace` store
- SSE 连接**不经过** axios 拦截器，因此 401 静默续期逻辑不覆盖 SSE 连接

---

## 5. 关键数据约束

### 5.1 时间格式

- 所有时间字段使用 **ISO 8601 带时区偏移** 的字符串，如 `2026-07-17T14:00:00+08:00`
- 前端使用 `dayjs` 做格式化和日期运算，但提交后端前必须恢复为 ISO 8601 字符串

### 5.2 ID 类型

- 所有 ID 字段均为字符串，前端不得转换为 `Number`
- 示例：`task_id`、`plan_id`、`run_id`、`session_id` 等

### 5.3 枚举消费

- 枚举类型定义在 `src/types/index.ts` 中，前端直接使用
- `ReminderChannel` 包含 `'EMAIL'`，但 UI 展示和可选项中必须过滤 `channel !== 'EMAIL'`
- `ReportPeriod` 首版仅支持 `'WEEKLY'`、`'MONTHLY'`，不暴露 `'CUSTOM'`

### 5.4 空值规则

- 可空字段使用 `string | null`、`number | null` 等显式联合类型
- 前端表单提交时，未填写字段应传 `null` 或按接口契约省略，不得传空字符串占位

---

## 6. 前后端契约对齐点

由于后端也有独立的 SDD，前端数据模型需与后端在以下关键点对齐：

| 对齐点 | 前端职责 | 后端职责 |
|--------|----------|----------|
| `types/index.ts` 字段 | 与后端接口契约完全一致 | 定义并冻结接口契约 |
| 统一响应信封 `ApiEnvelope` | 校验结构、提取 `data` | 返回统一结构 |
| 请求头 `Authorization`/`X-Request-Id`/`Idempotency-Key`/`If-Match` | 按场景正确生成和携带 | 按规则校验这些头 |
| 游标分页 `CursorPage` | 正确解析 `next_cursor`/`has_more` | 返回正确分页结构 |
| SSE 事件协议 | 按事件名分发处理 | 按协议发送事件 |
| 错误码 | 映射到用户可见提示 | 返回标准错误码和 message |

> 本数据模型文档**不假设后端具体实现**，所有描述均基于前端消费的接口契约与类型定义。

---

## 7. 与后端数据模型合并的说明

在最终联调阶段：
- 前端以 `src/types/index.ts` 和 `src/api/*.ts` 作为契约消费方的事实来源
- 后端 SDD 中的数据库设计应能支撑前端接口契约返回的字段
- 若后端字段变更，需同步更新 `src/types/index.ts` 和 `src/api/*.ts`
- 本前端 SDD 的 `data-model.md` 仅描述前端状态与类型，不替代后端数据模型文档
