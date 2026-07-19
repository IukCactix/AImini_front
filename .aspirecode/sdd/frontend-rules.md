# 前端专属编码规范

## 技术栈

- Vue 3.5（Composition API）
- TypeScript 5.7
- Vite 6
- Vue Router 4.5
- Pinia 2.3
- Element Plus 2.9
- Axios 1.7
- dayjs 1.11
- ECharts 5.6
- @microsoft/fetch-event-source

## 目录结构约定

```
src/
  api/           # Axios 封装 + 按业务域拆分的 API 模块
  types/         # 与后端契约对应的 TypeScript 类型（index.ts 为入口）
  stores/        # Pinia store（如 auth.ts、workspace.ts）
  router/        # Vue Router 配置（index.ts 为入口）
  views/         # 用户端 + 管理端视图页面
  components/    # 通用组件 + 业务组件
  layouts/       # 布局组件（UserLayout、AdminLayout）
  utils/         # 工具函数
  styles/        # 样式文件
```

- 新增 API 按业务域在 `src/api/` 下新建文件。
- 新增类型在 `src/types/` 下补充，并与后端契约保持一致。
- 新增组件优先在 `src/components/` 下按业务域分子目录。
- 新增页面在 `src/views/` 下按路由/业务域分子目录。
- 新增工具函数在 `src/utils/` 下新建文件，避免全部写入 `index.ts`。

## Vue SFC 规范

1. 使用 `<script setup lang="ts">` + Composition API。
2. 组件名使用 PascalCase，文件名与组件名一致。
3. `props` 与 `emits` 使用显式类型声明。
4. 模板中避免复杂表达式，优先使用计算属性或工具函数。
5. 样式使用 `scoped` 或 CSS Modules，避免全局污染；全局样式仅允许在 `src/styles/` 中定义。
6. 组件 Props 尽量只读，事件通过 `emit` 向上传递，避免直接修改父组件状态。

## TypeScript 规范

1. 启用严格模式，禁止隐式 `any`。
2. 所有 API 请求/响应类型必须显式定义，避免使用 `any` 或 `Record<string, any>`。
3. 优先使用 `interface` 描述对象结构，使用 `type` 描述联合类型、工具类型。
4. 枚举使用 `as const` 或联合类型替代 `enum`。
5. 工具函数必须标注返回值类型，复杂逻辑添加 JSDoc。
6. 禁止在业务代码中使用 `@ts-ignore`；如确需使用，需附带注释说明原因。

## 状态管理约定（Pinia）

1. 一个业务域对应一个 store，避免 store 过大。
2. store 中只保留与 UI 状态相关的数据，不缓存可通过计算或 API 获取的数据。
3. `actions` 处理异步副作用，`getters` 处理派生状态。
4. 跨 store 通信通过事件或 actions 调用，避免直接互相引用 state。
5. 已有 `src/stores/auth.ts` 与 `src/stores/workspace.ts` 为存量 store，新增功能优先新建 store。

## API 层约定（Axios）

1. 所有 HTTP 请求统一通过 `src/api/` 下业务模块导出，禁止在组件中直接调用 `axios`。
2. 请求/响应类型定义在 `src/types/` 中，API 模块必须引用这些类型。
3. 统一拦截器处理认证、错误提示、loading 状态；业务代码不单独处理 401/403。
4. 后端 SSE/流式接口使用 `@microsoft/fetch-event-source` 封装，不混用 `axios`。
5. API 函数名使用 `verb + Noun` 形式（如 `getUserList`、`createWorkspace`）。
6. 新增 API 文件需补充 `test:api` 或 `test:contract` 可覆盖的契约测试。

## 组件设计规范

1. 组件分类：
   - `Base*` / 通用组件：纯展示、可复用、无业务依赖。
   - 业务组件：与具体业务相关，可跨页面复用。
   - 页面组件：只负责页面组装，逻辑下沉到 composables 或 store。
2. 通用组件优先使用 Element Plus 提供的组件，避免重复造轮子。
3. 组件 props 类型与 `src/types/` 中类型复用，避免重复定义。
4. 表单校验统一使用 Element Plus `Form Rules`，校验规则可提取为共享函数。
5. 图表组件使用 ECharts，封装为独立组件，避免在页面组件中直接初始化图表实例。

## 样式规范

1. 使用 SCSS / CSS 变量管理主题色，统一在 `src/styles/` 下定义。
2. 组件内样式使用 `scoped`；全局样式通过 `src/styles/` 入口注入。
3. 避免使用标签选择器与深度嵌套（最大嵌套不超过 3 层）。
4. 使用 Element Plus 的 CSS 变量控制主题，尽量不覆盖内部样式。
5. 响应式布局优先使用 Element Plus 的栅格系统，避免手写大量媒体查询。

## 工具函数规范

1. 工具函数按功能分文件，放置于 `src/utils/`。
2. 时间处理统一使用 `dayjs`，禁止混用 `moment` 或原生 `Date` 格式化。
3. 纯函数优先，避免在工具函数中操作 DOM 或修改全局状态。
4. 高频工具函数可导出为 composable，供 Vue 组件使用。

## 路由规范

1. 路由配置集中在 `src/router/index.ts`，新增路由在此维护。
2. 路由路径使用 kebab-case，路由名称使用 camelCase/PascalCase。
3. 路由守卫中处理认证与权限跳转，业务组件不直接判断登录态。
4. 路由元信息（`meta`）用于控制布局、权限、面包屑等。

## 测试门禁

1. 新增 API 模块必须补充契约或接口测试，确保与后端契约一致。
2. 新增关键组件/工具函数应补充单元测试或组件测试。
3. 提交前必须执行并通过：
   - `npm run typecheck`
   - `npm run test:api`
   - `npm run test:contract`
   - `npm run test:frontend`
   - `npm run build`
4. 测试用例语义清晰，避免测试与实现耦合。

## 安全规范

1. 敏感信息（Token、密钥、密码）禁止硬编码在源码中，统一使用环境变量或运行时注入。
2. 用户输入必须校验与转义，防止 XSS；使用 `v-html` 需谨慎并确保内容可信。
3. API 请求中的认证头由拦截器统一附加，不在业务代码中拼接。
4. 禁止在日志、错误提示中输出敏感信息。

## 性能规范

1. 大数据列表使用虚拟滚动或分页，避免一次性渲染大量 DOM。
2. 图表组件在卸载时销毁实例，避免内存泄漏。
3. 合理使用 `computed`、`watchEffect` 与 `onScopeDispose`，避免不必要的副作用。
4. 路由与组件按需加载，减少首屏资源体积。

## 存量代码保护（brownfield）

- 修改既有文件前需用户确认。
- 新增功能优先新建类/文件/组件，不直接在既有类/组件中添加方法或修改字段。
- 与存量代码交互时，按技术栈使用适配器模式或最小接入点改动。
- 审查范围仅限本次新增代码。
- 禁止删除、重命名、移动既有文件和接口。
