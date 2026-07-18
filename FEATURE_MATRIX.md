# v4.0 功能实现映射

| 模块 | 页面 | 真实接口 |
|---|---|---|
| 登录 | `/login` | `/auth/*`、微信 challenge |
| U-001 | `/goal` | Agent Session + SSE |
| U-002/U-003 | `/plan/:id` | Plan GET/PATCH/validate/execute/reject |
| U-004 | `/calendar` | dashboard/calendar/tasks |
| U-005 | `/progress`、`/tasks/:id` | progress/start/complete/postpone/activities |
| U-006 | `/query` | Agent SSE + ActionProposal |
| U-007 | `/reminders` | reminders/notifications/deliveries/channels |
| U-008 | `/reports` | reports:generate/list/detail |
| U-009 | `/profile` | profile/preferences/password |
| A-001 | `/admin/users` | admins/users/roles/orgs/audit |
| A-002 | `/admin/agents` | agents/prompts/tools/strategy |
| A-003 | `/admin/traces` | agent-runs/detail/export |
| A-004 | `/admin/notifications` | channels/templates/test |
| A-005 | `/admin/metrics` | summary/trends/interventions |

核心安全规则均依赖后端最终校验，前端只负责正确传递版本、幂等键和用户确认。
