# 前端—Java 后端接口对接文档

> 基线：v4.0 PRD + `02-API-统一接口文档.md` v1.0  
> 调用方向：Browser / Vue → Spring Boot `/api/v1/*`  
> 算法服务不对浏览器开放。

## 1. 通用约定

- JSON 字段统一 `snake_case`，时间使用带时区的 ISO 8601。
- 对外 ID 一律按字符串处理，前端不得转为 JavaScript Number。
- 成功响应：`{code:"OK", message:"success", data, trace_id}`。
- HTTP 状态码表达协议结果，业务错误码位于 `code`。
- 登录请求外，其余接口使用 `Authorization: Bearer <access_token>`。
- 更新资源携带 `If-Match: "<version>"`。
- 创建、执行和批量命令携带 `Idempotency-Key: <UUID>`。
- SSE 恢复携带 `Last-Event-ID`。
- 401 时前端尝试 `/auth/refresh`；刷新失败则清理会话并回登录页。

## 2. 认证与当前用户

| 方法 | 路径 | 前端用途 |
|---|---|---|
| POST | `/api/v1/auth/login` | 用户名密码登录 |
| POST | `/api/v1/auth/refresh` | 轮换访问令牌 |
| POST | `/api/v1/auth/logout` | 注销会话 |
| GET | `/api/v1/auth/me` | 当前用户、角色、权限、组织范围 |
| POST | `/api/v1/auth/password` | 修改本人密码 |
| POST | `/api/v1/auth/wechat/challenges` | 创建微信扫码挑战 |
| GET | `/api/v1/auth/wechat/challenges/{id}` | 轮询扫码状态 |
| POST | `/api/v1/auth/wechat/challenges/{id}/verify` | 验证码登录 |

角色固定为 `SUPER_ADMIN / ADMIN / USER`。前端仅根据后端返回权限控制入口可见性，后端仍必须再次鉴权。

## 3. Agent 会话和 SSE

| 方法 | 路径 | 用途 |
|---|---|---|
| POST | `/api/v1/agent/sessions` | 创建会话 |
| GET | `/api/v1/agent/sessions` | 会话列表 |
| GET | `/api/v1/agent/sessions/{session_id}` | 会话详情 |
| POST | `/api/v1/agent/sessions/{session_id}/messages:stream` | 发送消息并接收 SSE |
| GET | `/api/v1/agent/runs/{run_id}` | 查询运行终态 |
| GET | `/api/v1/agent/runs/{run_id}/events` | 断线补拉事件 |
| POST | `/api/v1/agent/runs/{run_id}/cancel` | 尽力取消运行 |
| POST | `/api/v1/agent/feedback` | 提交评价或人工修正 |

请求体不允许出现 `user_id`，用户身份只取自 JWT。

## 4. 计划草案与执行

| 方法 | 路径 | 关键头 | 用途 |
|---|---|---|---|
| GET | `/api/v1/plans/{plan_id}` | JWT | 读取后端草案 |
| PATCH | `/api/v1/plans/{plan_id}` | `If-Match` | 编辑草案、冲突处理 |
| POST | `/api/v1/plans/{plan_id}:validate` | `If-Match` | 后端确定性校验，冻结为 READY |
| POST | `/api/v1/plans/{plan_id}:execute` | `If-Match` + `Idempotency-Key` | 原子创建任务、时间块、提醒 |
| POST | `/api/v1/plans/{plan_id}:reject` | `If-Match` | 放弃草案 |

计划状态：`DRAFT / READY / EXECUTING / EXECUTED / FAILED / REJECTED / EXPIRED`。

执行请求必须携带后端生成的 `content_hash` 和 `acknowledged=true`。前端不能自行构造或绕过哈希。

## 5. 看板与任务

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/api/v1/dashboard/overview` | 总数、待开始、进行中、完成、逾期统计 |
| GET | `/api/v1/dashboard/calendar` | 日/周/月看板 |
| GET/POST | `/api/v1/tasks` | 查询或手工创建任务 |
| GET/PATCH/DELETE | `/api/v1/tasks/{task_id}` | 详情、基础字段、软删除 |
| PATCH | `/api/v1/tasks/{task_id}/schedule` | 调整计划时间 |
| PATCH | `/api/v1/tasks/{task_id}/progress` | 更新进度 |
| POST | `/api/v1/tasks/{task_id}:start` | 开始任务 |
| POST | `/api/v1/tasks/{task_id}:complete` | 完成任务，可提交实际分钟 |
| POST | `/api/v1/tasks/{task_id}:postpone` | 延期，原因必填 |
| GET | `/api/v1/tasks/{task_id}/activities` | 操作轨迹 |
| POST | `/api/v1/tasks:batch-complete` | 幂等批量完成 |
| POST | `/api/v1/tasks:batch-delete` | 幂等批量软删除 |

任务持久化状态只有 `PENDING / IN_PROGRESS / DONE / CANCELLED`。`overdue` 为响应中的布尔派生字段。

## 6. 对话变更提案

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/api/v1/action-proposals/{proposal_id}` | 读取待确认提案 |
| POST | `/api/v1/action-proposals/{proposal_id}:execute` | 幂等确认执行 |
| POST | `/api/v1/action-proposals/{proposal_id}:reject` | 拒绝提案 |

对话中的修改、删除、重规划请求只产生提案；未确认前业务数据不变化。

## 7. 提醒、通知、报告和个人中心

| 分组 | 接口 |
|---|---|
| 提醒 | `GET/POST /reminders`、`PATCH/DELETE /reminders/{id}` |
| 站内通知 | `GET /notifications`、`POST /notifications/{id}:read` |
| 投递历史 | `GET /notification-deliveries` |
| 可用渠道 | `GET /user/available-channels` |
| 报告 | `POST /reports:generate`、`GET /reports`、`GET /reports/{id}` |
| 资料 | `GET/PATCH /user/profile` |
| 偏好 | `GET/PUT /user/preferences` |

当前前端可选渠道：`IN_APP / WECHAT_OFFICIAL_ACCOUNT`。`EMAIL` 仅作为历史兼容枚举保留，不在任何页面提供选择。

## 8. 管理端

### A-001 用户权限

- `/admin/admins`：超管管理管理员。
- `/admin/super-admin:transfer`：原子转移唯一超管。
- `/admin/roles`：固定角色及权限矩阵。
- `/admin/users`：按组织范围管理普通用户。
- `/admin/organizations`：组织树。
- `/admin/audit-logs`、`/admin/audit-logs:export`：不可变审计。

### A-002 Agent 配置

- `/admin/agents`
- `/admin/prompts` 及不可变版本、测试、发布、回滚接口
- `/admin/tools`：后端只读 Tool 注册表
- `/admin/strategies/current`：策略版本

### A-003 全链路日志

- `GET /admin/agent-runs`
- `GET /admin/agent-runs/{run_id}`
- `POST /admin/agent-runs:export`

### A-004 通知渠道

- `GET/PATCH /admin/notification-channels`
- `POST /admin/notification-channels/{code}:test`
- `GET/POST/PATCH /admin/message-templates`

密钥响应仅返回掩码，前端不缓存或回显明文。

### A-005 效果评估

- `/admin/metrics/summary`
- `/admin/metrics/trends`
- `/admin/metrics/interventions`

准确率、干预率等指标同时展示 `sample_size`。

## 9. 错误处理重点

- `VERSION_CONFLICT`：刷新最新资源，不覆盖后端新数据。
- `IDEMPOTENCY_CONFLICT`：同一幂等键不能配不同请求体。
- `PLAN_EXPIRED`：重新生成计划。
- `CONFLICT_NOT_RESOLVED`：定位冲突并处理。
- `SUPER_ADMIN_SINGLETON_VIOLATION`：禁止破坏唯一超管。
- `ALGORITHM_UNAVAILABLE / ALGORITHM_TIMEOUT`：保留用户输入并提供手工创建入口。


## U-007 新建提醒初始化

- `GET /api/v1/reminders/create-options`：返回当前用户全部未删除任务，用于任务名称下拉框。
