# 提醒提前时间改为秒级：前端改动说明

## 目标

将“提前分钟”的固定选项改为用户可编辑的秒数输入，并调用秒级提醒接口。

## 接口契约

后端完成迁移后，提醒相关请求和响应使用 `lead_seconds`，单位为秒。

```json
{
  "task_id": "7",
  "lead_seconds": 90,
  "channels": ["IN_APP"]
}
```

`90` 表示任务触发时间前 1 分 30 秒提醒。`0` 表示立即提醒。

## 需要修改的文件

### `src/views/user/RemindersView.vue`

1. 将“提前分钟”的 `el-select` 固定选项改为 `el-input-number`。
2. 表单状态从 `lead_minutes` 改为 `lead_seconds`。
3. 输入限制：整数、最小值 `0`、步长 `1`；最大值应与后端约定一致，建议 `2592000`（30 天）。
4. 字段标签改为“提前秒数”。
5. 提醒列表的“提前分钟”列改为“提前多久”，通过格式化函数显示：
   - `45` -> `45 秒`
   - `90` -> `1 分 30 秒`
   - `3600` -> `1 小时`
6. 新建、编辑提交分别传递 `lead_seconds`。

### `src/api/reminders.ts`

将创建和更新请求类型修改为：

```ts
create: (body: {
  task_id: string
  lead_seconds: number
  channels: ReminderChannel[]
}) => ...

update: (id: string, version: number, body: {
  lead_seconds?: number
  channels?: ReminderChannel[]
}) => ...
```

### `src/types/index.ts`

将 `Reminder` 中的字段替换为：

```ts
lead_seconds: number
```

新增格式化工具建议放在 `src/utils/format.ts`：

```ts
export function formatLeadSeconds(seconds: number): string
```

## 发布兼容

后端过渡期可能同时返回 `lead_seconds` 和 `lead_minutes`。前端读取时应优先使用 `lead_seconds`；缺失时使用 `lead_minutes * 60` 作为兼容回退。

前端不得在后端支持 `lead_seconds` 前先发布，否则新建、编辑提醒会请求失败。

## 范围外字段

以下字段目前仍是分钟单位，不应在本次弹窗改动中误改：

- `UserPreferences.default_lead_minutes`
- `PlanReminderSuggestion.lead_minutes`

如产品要求它们也支持秒级，应作为独立的接口与页面改造任务处理。

## 验收

1. 输入 `45`，创建请求包含 `lead_seconds: 45`。
2. 输入 `90`，列表显示 `1 分 30 秒`。
3. 编辑已有提醒后保存，仍保持秒数精度。
4. 输入负数、小数、超过最大值时，前端阻止提交并显示校验提示。
