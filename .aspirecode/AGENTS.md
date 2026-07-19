# 项目级 Agent 指令

## 项目基本信息

- **项目类型**: brownfield（存量项目）
- **技术栈**: Vue 3.5 + TypeScript 5.7 + Vite 6 + Vue Router 4.5 + Pinia 2.3 + Element Plus 2.9 + Axios 1.7 + dayjs 1.11 + ECharts 5.6 + @microsoft/fetch-event-source
- **项目根目录**: `E:\AImini_5\flowpilot-frontend-node-mock-test\frontend`
- **编码规范位置**:
  - 通用规范: `.aspirecode/sdd/rules.md`
  - 前端专属规范: `.aspirecode/sdd/frontend-rules.md`
- **SDD 根目录**: `.aspirecode/sdd`
- **版本目录**: `.aspirecode/sdd/feature_v2.0.0`
- **模块目录**: `.aspirecode/sdd/feature_v2.0.0/flowpilot-frontend`

## 子 Agent 使用约束

1. **编码前必读**: 所有子 Agent 在开始编码前必须阅读 `rules.md` 与 `frontend-rules.md`。
2. **单职责**: 子 Agent 仅负责本次被分配的前端编码任务，不处理后端、数据库、部署、运维等无关工作。
3. **上下文保护**: 子 Agent 不得修改 `task.yaml`、SDD 文档、编码规范文件或任何项目配置（如 `package.json`、`vite.config.ts`、`tsconfig.json`）除非任务明确授权。
4. **产物归属**: 本次新增代码统一归属到 `.aspirecode/sdd/feature_v2.0.0/flowpilot-frontend` 相关目录或按规范在 `src/` 下新建文件，不得随意变更已有目录结构。

## 存量代码保护原则（brownfield）

- 修改既有文件前必须取得用户明确确认。
- 新增功能优先新建类/文件/组件，不直接在既有类或组件中添加方法或修改字段。
- 与存量代码交互时，采用适配器模式或最小接入点改动，避免大面积重构。
- 代码审查与测试范围仅限本次新增代码，不强制要求修改既有实现以符合新规范。
- 禁止删除、重命名、移动既有文件和接口。

## 沟通与确认

- 当变更可能影响既有文件、接口契约、路由、全局状态或构建配置时，必须先向用户说明影响范围并等待确认。
