# 前端—Hermes Agent 对接文档（经 Java Agent Gateway）

> v4.0 冻结规则：**浏览器不直连 Hermes**。  
> 实际链路：Vue → Java `/api/v1/agent/*` → Algorithm/Hermes `/internal/v1/*`。

## 1. 为什么不直连

- 用户身份必须由 Java 从用户 JWT 确定。
- Hermes 仅持有短期委托 JWT，不得接受前端传入的 `user_id`。
- 算法没有任何业务写接口；计划和变更必须由 Java 保存草案并由用户确认。
- Java 负责限流、Schema 校验、脱敏、事件持久化、审计和断线补拉。
- 生产环境 8642 端口只对后端服务网开放。

因此，“前端与 Hermes 对接”在代码中体现为**前端消费 Java 代理后的公共 SSE 契约**，不是调用 Hermes 原生 OpenAI 兼容接口。

## 2. 前端调用流程

1. `POST /api/v1/agent/sessions` 创建会话。
2. `POST /api/v1/agent/sessions/{id}/messages:stream` 发送消息。
3. 后端创建 Run、签发短期委托 JWT，并调用 Hermes/算法服务。
4. 算法调用后端只读 Tool API 获取任务、日程、空闲片和冲突事实。
5. 后端校验算法事件、持久化并重新生成公共 `event_id`。
6. 前端根据事件展示意图、追问、计划或变更提案。
7. `plan.ready` 后前端跳转 `/plan/{plan_id}`，后续只调用计划 API。
8. `action.proposed` 后前端读取提案，用户确认后调用提案执行 API。

## 3. SSE 请求

```http
POST /api/v1/agent/sessions/{session_id}/messages:stream
Authorization: Bearer <user_jwt>
Content-Type: application/json
X-Request-Id: <uuid>
Last-Event-ID: evt_000020   # 恢复时可选

{
  "message": "帮我安排下周五前完成新人培训汇报",
  "client_message_id": "<uuid>",
  "intent_hint": "TASK_PLAN"
}
```

前端不得发送 `user_id`、Hermes Key、委托令牌或算法配置快照。

## 4. 公共 SSE 事件

| 事件 | 前端处理 |
|---|---|
| `run.started` | 保存当前 `run_id`，进入加载态 |
| `run.status` | 更新阶段文案 |
| `text.delta` | 追加流式文字 |
| `intent.parsed` | 展示结构化意图和缺失字段 |
| `clarification.required` | 展示问题，等待用户补充 |
| `plan.ready` | 保存 `plan_id`，跳转计划预览 |
| `action.proposed` | 显示待确认变更卡片 |
| `report.ready` | 跳转报告详情 |
| `run.completed` | 结束加载态 |
| `run.failed` | 展示错误码、是否可重试 |
| `heartbeat` | 维持连接，不展示 |

事件格式：

```text
id: evt_000021
event: plan.ready
data: {"event_id":"evt_000021","run_id":"run_01J2","session_id":"ses_01J2","sequence":21,"occurred_at":"...","payload":{"plan_id":"pln_01J2","version":1}}

```

前端按 `event_id` 去重，不能按网络分片直接解析 JSON。

## 5. 断线恢复

- 前端记录本次页面内存中的最后 `event_id`。
- 网络恢复后调用：`GET /api/v1/agent/runs/{run_id}/events?after_event_id=...`。
- Run 仍在继续时，可以重新建立 SSE 并传 `Last-Event-ID`。
- 页面刷新后可通过会话和 Run 查询恢复；前端不使用 localStorage 保存业务运行数据。

## 6. 计划与确认边界

`plan.ready` 只表示后端已保存 `DRAFT` 草案，并未创建任务。

执行链：

```text
plan.ready
  → GET /plans/{id}
  → PATCH /plans/{id} + If-Match
  → POST /plans/{id}:validate + If-Match
  → READY + content_hash
  → 用户勾选确认
  → POST /plans/{id}:execute
     + If-Match
     + Idempotency-Key
     + content_hash
```

前端不调用 Hermes approval 接口，也不向算法传 `confirmed=true`。

## 7. 对话写操作

Hermes 对“移动任务、删除任务、重新规划”等请求只能生成结构化建议。Java 将建议保存为 `ActionProposal` 并发送 `action.proposed`。

前端：

- `GET /action-proposals/{id}` 展示前后值、版本、风险等级。
- 用户确认：`POST /action-proposals/{id}:execute`。
- 用户拒绝：`POST /action-proposals/{id}:reject`。

目标版本变化时后端返回 `VERSION_CONFLICT`，前端要求重新生成提案。

## 8. 后端—Hermes 内部契约（供联调理解）

Java 调算法：

- `POST /internal/v1/agent/runs:stream`
- `POST /internal/v1/agent/runs/{run_id}:cancel`
- `GET /internal/v1/health`
- `GET /internal/v1/capabilities`

使用 mTLS + 2 分钟短期委托 JWT。算法调用 Java 的 Tool API 全部只读：

- `/internal/v1/tools/tasks`
- `/internal/v1/tools/schedules`
- `/internal/v1/tools/free-slots`
- `/internal/v1/tools/conflicts:check`
- `/internal/v1/tools/reports`
- `/internal/v1/tools/preferences/scheduling`

不存在内部写任务、改状态或确认执行接口。

## 9. 前端实现位置

- `src/api/agent.ts`：会话、Run、事件补拉、SSE。
- `src/views/user/IntentView.vue`：计划生成事件消费。
- `src/views/user/QueryView.vue`：查询和变更提案事件消费。
- `src/api/plans.ts`：计划草案校验与执行。
- `src/api/proposals.ts`：对话变更提案确认。
