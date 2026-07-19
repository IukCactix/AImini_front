# AImini 前端服务器整合说明

## 合并基线

- 页面结构、视觉样式与响应式规则：`AImini_front`。
- 服务器接口契约：`flowpilot-frontend-node-mock-test-v1.6`。
- 逻辑增量：`frontend_code_changes.md` 与 `flowpilot-frontend-v1.8.5-in-app-reminder-popup`。

## 已合并

- Agent SSE：`alg.*` 事件映射、事件体 `event` 兼容、响应类型校验、错误事件、`Last-Event-ID` 恢复。
- HTTP：统一 `ApiEnvelope` 解包、HTTP 200 业务错误识别、204、401 刷新与后端错误提示。
- 计划：内联草案、临时草案持久化、保存、校验、执行、拒绝及幂等/版本控制。
- 微信 WebView：兼容不支持 `crypto.randomUUID()` 的浏览器。
- 提醒：服务器继续使用 `lead_minutes`；秒级/分钟级编辑通过浏览器本地偏好精确触发站内弹窗。
- 用户端全局站内提醒弹窗、取消提醒后本地移除、管理端模板主题可读预览。
- 创建普通用户不再要求组织 ID，提交时固定传 `org_id: null`。
- 保留 AImini 的页面模板、全局样式、日程页及额外 `QueryView` / `GanttBoard` 代码。

## 服务器启动

后端默认监听 `localhost:8080`，前端开发代理已写入 `.env`。

```powershell
npm install
npm run dev:server
```

浏览器访问：`http://服务器IP:5173`。

生产部署：

```powershell
npm install
npm run build
npm run preview:server
```

也可以直接把 `dist` 目录交给 Nginx，并将 `/api/v1` 反向代理到 Java 服务。

## 验证结果

- `npm run typecheck`：通过。
- `npm run build`：通过。
- `npm run test:api`：100/100 个 API 操作、83 项业务断言通过。
- `npm run test:contract`：84 项字段级契约和异常场景断言通过。
- Vite 开发服务：启动成功并可访问首页。
- Vite 生产预览：启动成功并可访问构建页面。

构建仅有 ECharts / Element Plus 相关的大 chunk 警告，不影响当前服务器跑通。
