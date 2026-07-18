# FlowPilot 前端 + Node.js 模拟后端 v1.5

本项目只用于验证 Vue 前端，不依赖 Java、Python、MySQL 或 Redis。

- Vue 前端只调用 `/api/v1/*`。
- `mock-backend/server.mjs` 使用 Node.js 内置 `http` 模块模拟后端。
- 模拟数据仅保存在 Node.js 进程内，重启后恢复预置状态。
- 前端不使用 localStorage 保存任务、计划、提醒、报告或指标。
- 正式 Spring Boot 使用同一接口契约后，前端无需切换 API 代码。
- 项目不包含 `.bat`，全部使用命令行。

## 本版改进

- `ReportPeriod` 首版固定为 `WEEKLY | MONTHLY`，移除未冻结的 `CUSTOM`。
- 新增 `ProposalStatus`、`RiskLevel`、`ConflictSeverity`、`ExportStatus` 等类型。
- Task、AgentRun、通知、用户和渠道等字段按真实业务支持 `null`。
- 列表 API 改成明确的 Query 类型，统一支持 `cursor`、`limit`、`sort`。
- 计划校验增加 `If-Match`，避免旧版本草案被错误冻结。
- 所有创建、执行和批量命令校验 `Idempotency-Key`。
- HTTP 204 不解析 JSON；统一响应不允许二次 `data` 包装。
- 消息模板更新使用 `/admin/message-templates/{template_id}`。
- 补齐计划更新、管理员范围、超管转移、角色权限和 Agent 状态等响应类型。
- 新增字段级异常与边界测试。

## 环境

```text
Node.js 20 或更高版本
npm 10 或更高版本
```

Node.js 24 已兼容；`dev:mock` 直接使用当前 Node 启动 Vite，不调用 `npm.cmd`。

## 第一次安装

```powershell
npm config delete proxy
npm config delete https-proxy
npm config set registry https://registry.npmmirror.com/
npm ci --no-audit --no-fund
```

## 同时启动前端和模拟后端

```powershell
npm run dev:mock
```

```text
前端：http://127.0.0.1:5173
模拟后端：http://127.0.0.1:8080
健康检查：http://127.0.0.1:8080/health
```

账号：

```text
普通用户：alice / 123456
管理员：admin / 123456
超级管理员：root / 123456
微信验证码：123456
```

按 `Ctrl + C` 同时停止两个进程。

## 分开启动

终端一：

```powershell
npm run mock:server
```

终端二：

```powershell
npm run dev
```

## 接口测试

完整路径覆盖：

```powershell
npm run test:api
```

字段、错误和边界测试：

```powershell
npm run test:contract
```

完整前端检查：

```powershell
npm run test:frontend
```

## 正式 Java 后端联调

只启动前端：

```powershell
npm run dev
```

确保 Spring Boot 运行于：

```text
http://127.0.0.1:8080
```

Vite 会把 `/api/*` 转发到该地址。

## v1.5 本轮调整

- U-001 更名为“智能对话”，并删除独立的 U-006 对话查询页面。
- 计划确认不再弹出执行确认框，校验通过后直接调用执行接口。
- U-002/U-003 任务编辑增加提醒时间、重复次数和提醒方式，隐藏依赖列。
- U-004 新增 `PATCH /api/v1/tasks/{task_id}/calendar` 原子编辑接口；任务清单只保留编辑和取消。
- U-004 手工创建移除可见性，增强跨日和凌晨任务标题显示。
- U-005 删除操作轨迹展示区。
- U-007 修复提醒编辑，移除邮件选项，发送状态中文化。
- U-008 周期中文化并删除报告列表状态列。
- 详见 `../docs/本轮功能调整与接口说明-v1.5.md`。

## v1.4 本轮调整

- U-002/U-003 移除甘特图与冲突处理展示，保留任务编辑、保存、校验和确认执行。
- U-004 日/周视图扩展为 00:00–24:00，跨日任务在相邻日期分段显示，仍不支持拖动。
- 修复 U-004 任务清单“编辑”无响应。
- 管理端侧栏补齐导航图标。
- U-007 站内通知移除类型列。
- U-001 移除识别结果展示区。
- HIGH / MEDIUM / MID / LOW 优先级全局显示为高 / 中 / 中 / 低。
- 本轮未新增、删除或重命名接口，详见 `../docs/本轮功能调整与接口说明-v1.4.md`。

## v1.3 本轮调整

- A-001 用户列表前端分页，移除角色权限与组织标签页。
- 用户端和管理端侧栏支持展开/收起。
- U-004 使用无拖动的日/周/月日历视图。
- U-001 根据 SSE `intent_hint` 分流，TASK_PLAN 先在当前页编辑草案与处理冲突。
- U-007 使用新增的 `GET /api/v1/reminders/create-options` 加载任务名称下拉框。
- 完整接口说明见 `../docs/本轮功能调整与接口说明-v1.3.md`。
