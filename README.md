# FlowPilot 前端 + Node.js 模拟后端 v1.2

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
