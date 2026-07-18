# FlowPilot 前端 + Node.js 模拟后端

本项目只用于验证 Vue 前端，不依赖 Java、Python、MySQL 或 Redis。

- Vue 前端仍然只调用 `/api/v1/*`。
- `mock-backend/server.mjs` 使用 Node.js 内置 `http` 模块模拟后端。
- 模拟数据只保存在 Node.js 进程内，重启后恢复预置状态。
- 前端未使用 localStorage 保存任务、计划、提醒、报告或指标。
- 正式 Java 后端完成后，停止模拟后端并在 8080 端口启动 Spring Boot，前端接口代码无需修改。

## 环境

```text
Node.js 20 或更高版本
npm 10 或更高版本
```

## 第一次安装

在项目根目录执行：

```powershell
npm config delete proxy
npm config delete https-proxy
npm config set registry https://registry.npmmirror.com/
npm ci --no-audit --no-fund
```

## 一条命令启动前端和模拟后端

```powershell
npm run dev:mock
```

访问：

```text
前端：http://127.0.0.1:5173
模拟后端：http://127.0.0.1:8080
健康检查：http://127.0.0.1:8080/health
```

测试账号：

```text
普通用户：alice / 123456
管理员：admin / 123456
超级管理员：root / 123456
微信验证码：123456
```

在运行窗口按 `Ctrl + C` 可同时停止前端与模拟后端。

## 分开启动

终端一：

```powershell
npm run mock:server
```

终端二：

```powershell
npm run dev
```

## 测试全部前端接口

不需要先启动模拟后端。测试脚本会自动启动临时服务、调用全部接口并关闭服务：

```powershell
npm run test:api
```

测试范围：

```text
97/97 个前端 API 操作
JWT 登录与刷新
微信扫码挑战
If-Match 乐观锁
Idempotency-Key 幂等执行
Agent SSE 事件
计划编辑、校验、执行、拒绝
任务、看板、进度、提醒、通知和报告
唯一超级管理员、用户、组织、Prompt、工具、策略、日志和指标
```

## 完整前端检查

下面的命令依次执行 TypeScript 检查、生产构建和全部接口测试：

```powershell
npm run test:frontend
```

## 正式 Java 后端联调

终端中只启动前端：

```powershell
npm run dev
```

并确保 Spring Boot 运行于：

```text
http://127.0.0.1:8080
```

Vite 会把 `/api/*` 转发到该地址。
