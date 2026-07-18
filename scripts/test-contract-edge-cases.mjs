import assert from 'node:assert/strict'
import { createMockBackend } from '../mock-backend/server.mjs'

const app = createMockBackend({ port: 0, quiet: true })
const { baseUrl } = await app.start()
const api = `${baseUrl}/api/v1`
let checks = 0

function pass(condition, message) {
  assert.ok(condition, message)
  checks += 1
}

async function raw(method, path, { token, body, headers = {} } = {}) {
  return fetch(`${api}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'X-Request-Id': crypto.randomUUID(),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function success(method, path, options = {}) {
  const response = await raw(method, path, options)
  assert.ok([200, 201, 202, 204].includes(response.status), `${method} ${path} 返回 ${response.status}`)
  if (response.status === 204) {
    pass((await response.text()) === '', `${method} ${path} 的 204 响应体必须为空`)
    return { response, data: undefined }
  }
  const payload = await response.json()
  pass(payload.code === 'OK', `${method} ${path} 应返回 code=OK`)
  pass(Boolean(payload.trace_id), `${method} ${path} 应返回 trace_id`)
  pass(!payload.data || !Object.prototype.hasOwnProperty.call(payload.data, 'data'), `${method} ${path} 不应出现二次 data 包装`)
  return { response, data: payload.data }
}

async function expectError(method, path, status, code, options = {}) {
  const response = await raw(method, path, options)
  assert.equal(response.status, status, `${method} ${path} HTTP 状态错误`)
  const payload = await response.json()
  pass(payload.code === code, `${method} ${path} 业务错误码应为 ${code}`)
  pass(Boolean(payload.trace_id), `${method} ${path} 错误响应缺少 trace_id`)
  return payload
}

async function login(username) {
  return (await success('POST', '/auth/login', { body: { username, password: '123456' } })).data
}

async function createPlan(token) {
  const session = (await success('POST', '/agent/sessions', {
    token,
    body: { scene: 'TASK_ASSISTANT' },
  })).data
  const response = await raw('POST', `/agent/sessions/${session.id}/messages:stream`, {
    token,
    body: {
      message: '帮我安排下周五前完成新人培训汇报',
      client_message_id: `client_${crypto.randomUUID()}`,
      intent_hint: 'TASK_PLAN',
    },
  })
  assert.equal(response.status, 200)
  const text = await response.text()
  const events = text.trim().split(/\n\n+/).map(block => {
    const lines = block.split('\n')
    const event = lines.find(line => line.startsWith('event:'))?.slice(6).trim()
    const json = lines.find(line => line.startsWith('data:'))?.slice(5).trim()
    return { event, data: JSON.parse(json) }
  })
  const started = events.find(item => item.event === 'run.started')?.data
  const ready = events.find(item => item.event === 'plan.ready')?.data?.payload
  pass(Boolean(started?.run_id && ready?.plan_id), 'SSE 应返回 run_id 和 plan_id')
  return { sessionId: session.id, runId: started.run_id, planId: ready.plan_id }
}

try {
  // 必填字段和统一错误格式
  await expectError('POST', '/auth/login', 400, 'VALIDATION_ERROR', {
    body: { username: 'alice' },
  })

  const alice = await login('alice')
  const root = await login('root')

  await expectError('POST', '/tasks', 400, 'VALIDATION_ERROR', {
    token: alice.access_token,
    body: { title: '缺少幂等键的任务' },
  })

  // 任务默认值、空值规则、字符串 ID 和无二次 data
  const task = (await success('POST', '/tasks', {
    token: alice.access_token,
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    body: { title: '仅包含必填字段的任务' },
  })).data
  pass(typeof task.id === 'string', '任务 ID 必须保持 string')
  pass(task.priority === 'MEDIUM' && task.visibility === 'PRIVATE', '任务默认优先级和可见范围错误')
  pass(task.planned_start_at === null && task.planned_end_at === null, '未排期任务时间应允许 null')
  pass(task.deadline_at === null && task.estimated_minutes === null, '截止时间和预计耗时应允许 null')
  pass(task.description === null, '未填写的任务说明应为 null')

  // 游标分页
  const firstPage = (await success('GET', '/tasks?limit=2', { token: alice.access_token })).data
  pass(firstPage.items.length === 2 && firstPage.has_more === true && firstPage.next_cursor !== null, '第一页游标分页结果错误')
  const secondPage = (await success('GET', `/tasks?limit=2&cursor=${firstPage.next_cursor}`, { token: alice.access_token })).data
  pass(secondPage.items.length > 0 && secondPage.items[0].id !== firstPage.items[0].id, 'cursor 未推进分页位置')

  // 乐观锁
  await expectError('PATCH', `/tasks/${task.id}`, 400, 'VALIDATION_ERROR', {
    token: alice.access_token,
    body: { title: '缺少 If-Match' },
  })
  await expectError('PATCH', `/tasks/${task.id}`, 409, 'VERSION_CONFLICT', {
    token: alice.access_token,
    headers: { 'If-Match': '"999"' },
    body: { title: '旧版本更新' },
  })
  await expectError('PATCH', `/tasks/${task.id}/calendar`, 400, 'VALIDATION_ERROR', {
    token: alice.access_token,
    body: { title: '缺少 If-Match', priority: 'MEDIUM', planned_start_at: null, planned_end_at: null },
  })
  await expectError('PATCH', `/tasks/${task.id}/progress`, 400, 'VALIDATION_ERROR', {
    token: alice.access_token,
    headers: { 'If-Match': `"${task.version}"` },
    body: { progress: 101 },
  })

  // 预置空值对象
  const unscheduled = (await success('GET', '/tasks/tsk_007', { token: alice.access_token })).data
  pass(unscheduled.description === null && unscheduled.estimated_minutes === null, '共享 Task 对象空值类型未保留')

  // 首版报告仅允许 WEEKLY/MONTHLY
  await expectError('POST', '/reports:generate', 400, 'VALIDATION_ERROR', {
    token: alice.access_token,
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    body: { period: 'CUSTOM', start_date: '2026-07-01', end_date: '2026-07-18' },
  })

  // 提醒数组约束
  await expectError('POST', '/reminders', 400, 'VALIDATION_ERROR', {
    token: alice.access_token,
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    body: { task_id: 'tsk_002', lead_minutes: 15, channels: [] },
  })

  // 计划 PATCH 返回完整 Plan；validate 必须带 If-Match
  const generated = await createPlan(alice.access_token)
  let plan = (await success('GET', `/plans/${generated.planId}`, { token: alice.access_token })).data
  await expectError('POST', `/plans/${plan.id}:validate`, 400, 'VALIDATION_ERROR', {
    token: alice.access_token,
  })
  const oldVersion = plan.version
  plan = (await success('PATCH', `/plans/${plan.id}`, {
    token: alice.access_token,
    headers: { 'If-Match': `"${plan.version}"` },
    body: {
      items: plan.items,
      conflict_resolutions: plan.conflicts.map(item => ({ conflict_id: item.id, resolution: 'RESCHEDULED' })),
    },
  })).data
  pass(plan.id === generated.planId && plan.version === oldVersion + 1 && Array.isArray(plan.items), 'PATCH Plan 应返回更新后的完整 Plan')

  // 明确的 204 空响应
  await success('POST', '/agent/feedback', {
    token: alice.access_token,
    body: { run_id: generated.runId, rating: 'UP', comment: '字段契约测试' },
  })

  const reminder = (await success('POST', '/reminders', {
    token: alice.access_token,
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    body: { task_id: 'tsk_002', lead_minutes: 15, channels: ['IN_APP'] },
  })).data
  await success('DELETE', `/reminders/${reminder.id}`, { token: alice.access_token })

  // 无关联通知、未投递记录和无需第三方配置的站内渠道允许 null
  const notifications = (await success('GET', '/notifications?limit=100', { token: alice.access_token })).data
  const systemNotice = notifications.items.find(item => item.type === 'SYSTEM')
  pass(systemNotice?.related_type === null && systemNotice?.related_id === null, 'SYSTEM 通知关联字段应允许 null')
  const deliveries = (await success('GET', '/notification-deliveries?limit=100', { token: alice.access_token })).data
  const pendingDelivery = deliveries.items.find(item => item.status === 'PENDING')
  pass(pendingDelivery?.last_attempt_at === null, 'PENDING 投递记录 last_attempt_at 应允许 null')
  const channels = (await success('GET', '/admin/notification-channels?limit=100', { token: root.access_token })).data
  const inApp = channels.items.find(item => item.code === 'IN_APP')
  pass(inApp?.app_id === null && inApp?.app_secret_masked === null, 'IN_APP 渠道配置字段应允许 null')

  // 消息模板使用 path ID 更新
  const template = (await success('POST', '/admin/message-templates', {
    token: root.access_token,
    body: { channel: 'IN_APP', scene: 'TASK_REMINDER', subject: '契约测试', body: '内容' },
  })).data
  const templateUpdated = (await success('PATCH', `/admin/message-templates/${template.id}`, {
    token: root.access_token,
    body: { subject: '契约测试-已更新' },
  })).data
  pass(templateUpdated.id === template.id && templateUpdated.subject.endsWith('已更新'), '消息模板更新必须通过 path template_id 定位')

  // 超级管理员转移显式返回结果
  const transfer = (await success('POST', '/admin/super-admin:transfer', {
    token: root.access_token,
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    body: { target_admin_user_id: 'usr_admin', current_password: '123456', reason: '字段契约测试' },
  })).data
  pass(transfer.previous_super_admin_id === 'usr_root' && transfer.new_super_admin_id === 'usr_admin', '超管转移结果缺少双方 ID')
  pass(transfer.sessions_revoked === true && transfer.reauthentication_required === true, '超管转移结果应通知会话失效与重新登录')

  console.log(`\nPASS: ${checks} 项字段级契约与异常场景断言通过`)
  console.log('PASS: 必填字段、空值、分页、If-Match、幂等键、204、模板 ID 和超管转移均已验证')
} finally {
  await app.stop()
}
