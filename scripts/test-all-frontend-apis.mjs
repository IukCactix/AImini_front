import assert from 'node:assert/strict'
import { createMockBackend, FRONTEND_ROUTE_IDS } from '../mock-backend/server.mjs'

const app = createMockBackend({ port:0, quiet:true })
const { baseUrl } = await app.start()
const api = `${baseUrl}/api/v1`
let checks = 0

function pass(condition, message) {
  assert.ok(condition, message)
  checks += 1
}

async function call(method, path, { token, body, headers = {}, expected = [200,201,202,204] } = {}) {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? {'Content-Type':'application/json'} : {}),
      ...(token ? {Authorization:`Bearer ${token}`} : {}),
      'X-Request-Id': crypto.randomUUID(),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!expected.includes(response.status)) {
    const text = await response.text()
    throw new Error(`${method} ${path} 预期 ${expected.join('/')}，实际 ${response.status}: ${text}`)
  }
  if (response.status === 204) return { status:204, data:null, response }
  const payload = await response.json()
  assert.equal(payload.code, 'OK', `${method} ${path} code 应为 OK`)
  assert.ok(payload.trace_id, `${method} ${path} 缺少 trace_id`)
  return { status:response.status, data:payload.data, response }
}

async function login(username, password='123456') {
  const {data}=await call('POST','/auth/login',{body:{username,password}})
  pass(Boolean(data.access_token && data.refresh_token),`${username} 登录应返回双令牌`)
  return data
}

async function sseMessage(token, sessionId, message, intent_hint=null) {
  const response = await fetch(`${api}/agent/sessions/${sessionId}/messages:stream`,{
    method:'POST',
    headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json','X-Request-Id':crypto.randomUUID()},
    body:JSON.stringify({message,client_message_id:`client_${crypto.randomUUID()}`,intent_hint}),
  })
  assert.equal(response.status,200,'SSE 应返回 HTTP 200')
  assert.match(response.headers.get('content-type')??'',/text\/event-stream/,'SSE Content-Type 错误')
  const text=await response.text()
  const blocks=text.trim().split(/\n\n+/)
  const events=blocks.map(block=>{
    const lines=block.split('\n');const name=lines.find(line=>line.startsWith('event:'))?.slice(6).trim();const dataText=lines.find(line=>line.startsWith('data:'))?.slice(5).trim();return{name,data:JSON.parse(dataText)}
  })
  pass(events.some(item=>item.name==='run.started'),'SSE 缺少 run.started')
  pass(events.some(item=>item.name==='run.completed'),'SSE 缺少 run.completed')
  pass(events.some(item=>item.data.intent_hint),'SSE 缺少 intent_hint')
  return events
}

try {
  // 1. 认证全部接口
  const registerName=`registered_${Date.now()}`
  const registered=(await call('POST','/auth/register',{body:{username:registerName,password:'12345678',display_name:'注册测试用户',email:`${registerName}@example.com`,timezone:'Asia/Shanghai'}})).data
  pass(registered.user.role==='USER' && registered.user.display_name==='注册测试用户' && Boolean(registered.access_token && registered.refresh_token),'注册接口应创建普通用户并自动登录')
  const registeredMe=(await call('GET','/auth/me',{token:registered.access_token})).data
  pass(registeredMe.id===registered.user.id && registeredMe.timezone==='Asia/Shanghai','注册后的访问令牌或用户信息错误')
  const alice = await login('alice')
  const admin = await login('admin')
  const root = await login('root')
  const me = (await call('GET','/auth/me',{token:alice.access_token})).data
  pass(me.role==='USER' && me.data_scope.type==='SELF','当前用户字段不完整')
  const refreshed = (await call('POST','/auth/refresh',{body:{refresh_token:alice.refresh_token}})).data
  pass(Boolean(refreshed.access_token && refreshed.refresh_token),'刷新令牌响应不完整')
  await call('POST','/auth/password',{token:alice.access_token,body:{old_password:'123456',new_password:'654321'}})
  await call('POST','/auth/password',{token:alice.access_token,body:{old_password:'654321',new_password:'123456'}})
  const wx = (await call('POST','/auth/wechat/challenges')).data
  pass(Boolean(wx.challenge_id && wx.qr_code_url),'微信挑战创建字段不完整')
  await call('GET',`/auth/wechat/challenges/${wx.challenge_id}`)
  const wxState=(await call('GET',`/auth/wechat/challenges/${wx.challenge_id}`)).data
  pass(wxState.status==='SCANNED','微信挑战第二次轮询应为 SCANNED')
  const wxLogin=(await call('POST',`/auth/wechat/challenges/${wx.challenge_id}/verify`,{body:{code:'123456'}})).data
  pass(wxLogin.user.role==='USER','微信验证登录用户不正确')

  // 2. Agent 会话、SSE、Run、事件和反馈
  const session=(await call('POST','/agent/sessions',{token:alice.access_token,body:{scene:'TASK_ASSISTANT'}})).data
  const sessionPage=(await call('GET','/agent/sessions?limit=20',{token:alice.access_token})).data
  pass(sessionPage.items.some(item=>item.id===session.id),'会话列表缺少新会话')
  const sessionDetail=(await call('GET',`/agent/sessions/${session.id}`,{token:alice.access_token})).data
  pass(Array.isArray(sessionDetail.recent_run_ids),'会话详情缺少 recent_run_ids')
  const planEvents=await sseMessage(alice.access_token,session.id,'帮我安排下周五前完成新人培训汇报','TASK_PLAN')
  const started=planEvents.find(item=>item.name==='run.started').data
  const planReady=planEvents.find(item=>item.name==='plan.ready').data.payload
  const run=(await call('GET',`/agent/runs/${started.run_id}`,{token:alice.access_token})).data
  pass(run.status==='SUCCEEDED' && run.intent==='TASK_PLAN','Run 终态不正确')
  const runEvents=(await call('GET',`/agent/runs/${started.run_id}/events`,{token:alice.access_token})).data
  pass(runEvents.items.length>=4,'Run 事件补拉数量不足')
  const cancel=(await call('POST',`/agent/runs/${started.run_id}/cancel`,{token:alice.access_token})).data
  pass(cancel.status==='SUCCEEDED','已结束 Run 的取消应保持终态')
  await call('POST','/agent/feedback',{token:alice.access_token,body:{run_id:started.run_id,rating:'UP',comment:'测试通过'}})
  const queryIntentEvents=await sseMessage(alice.access_token,session.id,'查询我现在有多少任务')
  pass(queryIntentEvents.find(item=>item.name==='intent.parsed').data.intent_hint==='QUERY','QUERY intent_hint 分流错误')
  const taskChangeIntentEvents=await sseMessage(alice.access_token,session.id,'把第一个任务调整到下午')
  pass(taskChangeIntentEvents.find(item=>item.name==='intent.parsed').data.intent_hint==='TASK_CHANGE','TASK_CHANGE intent_hint 分流错误')
  const reviewIntentEvents=await sseMessage(alice.access_token,session.id,'生成本周复盘')
  pass(reviewIntentEvents.find(item=>item.name==='intent.parsed').data.intent_hint==='REVIEW','REVIEW intent_hint 分流错误')
  const chatIntentEvents=await sseMessage(alice.access_token,session.id,'你好，聊聊今天的安排')
  pass(chatIntentEvents.find(item=>item.name==='intent.parsed').data.intent_hint==='CHAT','CHAT intent_hint 分流错误')

  // 3. 计划草案全部接口
  let plan=(await call('GET',`/plans/${planReady.plan_id}`,{token:alice.access_token})).data
  pass(plan.status==='DRAFT' && plan.items.length===4,'计划草案响应不完整')
  const conflictId=plan.conflicts[0].id
  plan.items[0].reminders[0].repeat_count=3
  plan=(await call('PATCH',`/plans/${plan.id}`,{token:alice.access_token,headers:{'If-Match':`"${plan.version}"`},body:{items:plan.items,conflict_resolutions:[{conflict_id:conflictId,resolution:'RESCHEDULED'}]}})).data
  pass(plan.items[0].reminders[0].repeat_count===3,'计划任务重复提醒次数未保存')
  const validated=(await call('POST',`/plans/${plan.id}:validate`,{token:alice.access_token,headers:{'If-Match':`"${plan.version}"`}})).data
  pass(validated.status==='READY' && validated.content_hash.startsWith('sha256:'),'计划校验结果不完整')
  const idem=crypto.randomUUID()
  const executed=(await call('POST',`/plans/${plan.id}:execute`,{token:alice.access_token,headers:{'If-Match':`"${validated.version}"`,'Idempotency-Key':idem},body:{content_hash:validated.content_hash,acknowledged:true}})).data
  pass(executed.created_task_ids.length===4,'计划执行创建任务数量错误')
  const executedAgain=(await call('POST',`/plans/${plan.id}:execute`,{token:alice.access_token,headers:{'If-Match':`"${validated.version}"`,'Idempotency-Key':idem},body:{content_hash:validated.content_hash,acknowledged:true}})).data
  pass(JSON.stringify(executedAgain)===JSON.stringify(executed),'相同幂等键应返回相同结果')
  const rejectEvents=await sseMessage(alice.access_token,session.id,'再生成一个备用计划','TASK_PLAN')
  const rejectPlanId=rejectEvents.find(item=>item.name==='plan.ready').data.payload.plan_id
  let removablePlan=(await call('GET',`/plans/${rejectPlanId}`,{token:alice.access_token})).data
  const conflictItemId=removablePlan.conflicts[0].plan_item_id
  removablePlan=(await call('PATCH',`/plans/${rejectPlanId}`,{token:alice.access_token,headers:{'If-Match':`"${removablePlan.version}"`},body:{items:removablePlan.items.filter(item=>item.client_item_id!==conflictItemId),conflict_resolutions:[]}})).data
  pass(removablePlan.items.length===3 && removablePlan.conflicts.length===0 && removablePlan.summary.task_count===3,'拒绝冲突项后应删除任务并清理冲突')
  const rejected=(await call('POST',`/plans/${rejectPlanId}:reject`,{token:alice.access_token,body:{reason:'测试放弃'}})).data
  pass(rejected.status==='REJECTED','计划放弃状态错误')

  // 4. 看板和任务全部接口
  const overview=(await call('GET','/dashboard/overview',{token:alice.access_token})).data
  pass(overview.total>0 && overview.in_progress>=1,'看板指标应有数据')
  const calendar=(await call('GET',`/dashboard/calendar?view=WEEK&date=${new Date().toISOString().slice(0,10)}`,{token:alice.access_token})).data
  pass(calendar.view==='WEEK' && calendar.days.length===7,'周看板响应错误')
  const taskList=(await call('GET','/tasks?limit=100',{token:alice.access_token})).data
  pass(taskList.items.length>=6,'任务列表预置数据不足')
  let created=(await call('POST','/tasks',{token:alice.access_token,headers:{'Idempotency-Key':crypto.randomUUID()},body:{title:'接口测试任务 A',description:'测试全部任务接口',priority:'HIGH',visibility:'PRIVATE',planned_start_at:addHoursForTest(10),planned_end_at:addHoursForTest(11),deadline_at:addHoursForTest(12),estimated_minutes:60}})).data
  const got=(await call('GET',`/tasks/${created.id}`,{token:alice.access_token})).data
  pass(got.title==='接口测试任务 A','任务详情字段错误')
  created=(await call('PATCH',`/tasks/${created.id}`,{token:alice.access_token,headers:{'If-Match':`"${created.version}"`},body:{title:'接口测试任务 A-更新',priority:'MEDIUM'}})).data
  created=(await call('PATCH',`/tasks/${created.id}/schedule`,{token:alice.access_token,headers:{'If-Match':`"${created.version}"`},body:{planned_start_at:addHoursForTest(12),planned_end_at:addHoursForTest(13)}})).data
  created=(await call('PATCH',`/tasks/${created.id}/calendar`,{token:alice.access_token,headers:{'If-Match':`"${created.version}"`},body:{title:'接口测试任务 A-日历编辑',description:'日历统一编辑接口',priority:'LOW',planned_start_at:addHoursForTest(14),planned_end_at:addHoursForTest(15),deadline_at:addHoursForTest(16),estimated_minutes:60}})).data
  pass(created.title.endsWith('日历编辑') && created.planned_start_at===addHoursForTest(14),'日程看板任务编辑接口错误')
  created=(await call('PATCH',`/tasks/${created.id}/progress`,{token:alice.access_token,headers:{'If-Match':`"${created.version}"`},body:{progress:40,actual_minutes:20}})).data
  pass(created.status==='IN_PROGRESS' && created.progress===40,'任务进度接口错误')
  const activities=(await call('GET',`/tasks/${created.id}/activities`,{token:alice.access_token})).data
  pass(Array.isArray(activities.items),'任务轨迹响应错误')

  let startTask=(await call('POST','/tasks',{token:alice.access_token,headers:{'Idempotency-Key':crypto.randomUUID()},body:{title:'接口测试任务 B',priority:'LOW',visibility:'PRIVATE'}})).data
  startTask=(await call('POST',`/tasks/${startTask.id}:start`,{token:alice.access_token})).data
  pass(startTask.status==='IN_PROGRESS','开始任务接口错误')
  startTask=(await call('POST',`/tasks/${startTask.id}:complete`,{token:alice.access_token,body:{actual_minutes:30}})).data
  pass(startTask.status==='DONE' && startTask.progress===100,'完成任务接口错误')

  let postponeTask=(await call('POST','/tasks',{token:alice.access_token,headers:{'Idempotency-Key':crypto.randomUUID()},body:{title:'接口测试任务 C',priority:'MEDIUM',visibility:'PRIVATE'}})).data
  postponeTask=(await call('POST',`/tasks/${postponeTask.id}:postpone`,{token:alice.access_token,body:{new_planned_start_at:addHoursForTest(20),new_planned_end_at:addHoursForTest(21),reason:'接口测试延期'}})).data
  pass(postponeTask.planned_start_at===addHoursForTest(20),'延期任务时间错误')

  const batchOne=(await call('POST','/tasks',{token:alice.access_token,headers:{'Idempotency-Key':crypto.randomUUID()},body:{title:'批量完成 1',priority:'LOW',visibility:'PRIVATE'}})).data
  const batchTwo=(await call('POST','/tasks',{token:alice.access_token,headers:{'Idempotency-Key':crypto.randomUUID()},body:{title:'批量完成 2',priority:'LOW',visibility:'PRIVATE'}})).data
  const batchComplete=(await call('POST','/tasks:batch-complete',{token:alice.access_token,headers:{'Idempotency-Key':crypto.randomUUID()},body:{task_ids:[batchOne.id,batchTwo.id]}})).data
  pass(batchComplete.succeeded_ids.length===2,'批量完成失败')
  const deleteOne=(await call('POST','/tasks',{token:alice.access_token,headers:{'Idempotency-Key':crypto.randomUUID()},body:{title:'批量删除 1',priority:'LOW',visibility:'PRIVATE'}})).data
  const batchDelete=(await call('POST','/tasks:batch-delete',{token:alice.access_token,headers:{'Idempotency-Key':crypto.randomUUID()},body:{task_ids:[deleteOne.id,'not_exists']}})).data
  pass(batchDelete.succeeded_ids.length===1 && batchDelete.failed.length===1,'批量删除结果错误')
  await call('DELETE',`/tasks/${created.id}`,{token:alice.access_token,headers:{'If-Match':`"${created.version}"`}})

  // 5. 对话提案全部接口
  const seedProposal=(await call('GET','/action-proposals/act_seed',{token:alice.access_token})).data
  const proposalExecuted=(await call('POST','/action-proposals/act_seed:execute',{token:alice.access_token,headers:{'Idempotency-Key':crypto.randomUUID()}})).data
  pass(proposalExecuted.status==='EXECUTED','提案执行错误')
  const changeEvents=await sseMessage(alice.access_token,session.id,'把第一个任务调整到下午')
  const proposalId=changeEvents.find(item=>item.name==='action.proposed').data.payload.proposal_id
  const proposalRejected=(await call('POST',`/action-proposals/${proposalId}:reject`,{token:alice.access_token,body:{reason:'暂不调整'}})).data
  pass(seedProposal.type==='UPDATE_TASK' && proposalRejected.status==='REJECTED','提案读取或拒绝错误')

  // 6. 提醒、通知、投递全部接口
  const createOptions=(await call('GET','/reminders/create-options',{token:alice.access_token})).data
  pass(Array.isArray(createOptions.tasks) && createOptions.tasks.every(task=>task.owner_id==='usr_alice' && task.status!=='CANCELLED'),'新建提醒任务下拉选项错误')
  const reminders=(await call('GET','/reminders',{token:alice.access_token})).data
  pass(reminders.items.length>=1,'提醒列表缺少预置数据')
  let reminder=(await call('POST','/reminders',{token:alice.access_token,headers:{'Idempotency-Key':crypto.randomUUID()},body:{task_id:'tsk_002',lead_minutes:15,channels:['IN_APP']}})).data
  reminder=(await call('PATCH',`/reminders/${reminder.id}`,{token:alice.access_token,headers:{'If-Match':`"${reminder.version}"`},body:{lead_minutes:30,channels:['IN_APP']}})).data
  pass(reminder.version===2 && reminder.channels.length===1 && reminder.channels[0]==='IN_APP','提醒更新错误')
  await call('DELETE',`/reminders/${reminder.id}`,{token:alice.access_token})
  const notifications=(await call('GET','/notifications',{token:alice.access_token})).data
  await call('POST',`/notifications/${notifications.items[0].id}:read`,{token:alice.access_token})
  const deliveries=(await call('GET','/notification-deliveries',{token:alice.access_token})).data
  const available=(await call('GET','/user/available-channels',{token:alice.access_token})).data
  pass(deliveries.items.length>=1 && available.channels.length===2 && available.channels.every(item=>item.channel!=='EMAIL'),'通知渠道或发送历史错误')

  // 7. 报告、资料、偏好全部接口
  const generated=(await call('POST','/reports:generate',{token:alice.access_token,headers:{'Idempotency-Key':crypto.randomUUID()},body:{period:'WEEKLY',start_date:'2026-07-13',end_date:'2026-07-19'}})).data
  const reports=(await call('GET','/reports?period=WEEKLY',{token:alice.access_token})).data
  const report=(await call('GET',`/reports/${generated.report_id}`,{token:alice.access_token})).data
  pass(reports.items.length>=1 && report.summary_text,'报告接口响应不完整')
  const profile=(await call('GET','/user/profile',{token:alice.access_token})).data
  const updatedProfile=(await call('PATCH','/user/profile',{token:alice.access_token,body:{display_name:'Alice Test',timezone:'Asia/Shanghai',avatar_url:null}})).data
  pass(profile.id===updatedProfile.id && updatedProfile.display_name==='Alice Test','个人资料更新错误')
  const preferences=(await call('GET','/user/preferences',{token:alice.access_token})).data
  const updatedPreferences=(await call('PUT','/user/preferences',{token:alice.access_token,body:{...preferences,default_lead_minutes:30}})).data
  pass(updatedPreferences.default_lead_minutes===30,'偏好更新错误')

  // 8. 管理后台全部接口
  const adminAccounts=(await call('GET','/admin/admins',{token:root.access_token})).data
  pass(adminAccounts.items.some(item=>item.role==='SUPER_ADMIN'),'管理员列表缺少超级管理员')
  const newUser=(await call('POST','/admin/users',{token:root.access_token,body:{username:`test_${Date.now()}`,password:'123456',display_name:'Test User',org_id:'org_dev'}})).data
  const userPage=(await call('GET','/admin/users',{token:root.access_token})).data
  pass(userPage.items.some(item=>item.id===newUser.id),'后台用户列表缺少新用户')
  const userDetail=(await call('GET',`/admin/users/${newUser.id}`,{token:root.access_token})).data
  const updatedUser=(await call('PATCH',`/admin/users/${newUser.id}`,{token:root.access_token,body:{display_name:'Test User Updated',org_id:'org_product'}})).data
  const disabledUser=(await call('PATCH',`/admin/users/${newUser.id}/status`,{token:root.access_token,body:{status:'DISABLED'}})).data
  pass(userDetail.role==='USER' && updatedUser.org_id==='org_product' && disabledUser.status==='DISABLED','后台用户管理错误')
  await call('PATCH',`/admin/users/${newUser.id}/status`,{token:root.access_token,body:{status:'ENABLED'}})
  const promoted=(await call('POST','/admin/admins',{token:root.access_token,headers:{'Idempotency-Key':crypto.randomUUID()},body:{user_id:newUser.id,org_ids:['org_dev']}})).data
  const scoped=(await call('PATCH',`/admin/admins/${newUser.id}/scopes`,{token:root.access_token,body:{org_ids:['org_dev','org_product']}})).data
  pass(promoted.role==='ADMIN' && scoped.org_ids.length===2,'管理员提升或范围设置错误')
  await call('DELETE',`/admin/admins/${newUser.id}`,{token:root.access_token})
  const roles=(await call('GET','/admin/roles',{token:admin.access_token})).data
  const roleUpdated=(await call('PUT','/admin/roles/ADMIN/permissions',{token:root.access_token,body:{permissions:['task:read:org','user:manage']}})).data
  pass(roles.roles.length===3 && roleUpdated.code==='ADMIN','角色接口错误')

  const org=(await call('POST','/admin/organizations',{token:root.access_token,body:{name:'前端测试组',parent_id:null}})).data
  const orgs=(await call('GET','/admin/organizations',{token:root.access_token})).data
  const updatedOrg=(await call('PATCH',`/admin/organizations/${org.id}`,{token:root.access_token,body:{name:'前端测试组-更新',parent_id:null}})).data
  pass(Array.isArray(orgs) && updatedOrg.name.endsWith('更新'),'组织接口错误')
  await call('DELETE',`/admin/organizations/${org.id}`,{token:root.access_token})

  const agents=(await call('GET','/admin/agents',{token:root.access_token})).data
  const agentUpdated=(await call('PATCH',`/admin/agents/${agents.items[0].id}/status`,{token:root.access_token,body:{status:'DISABLED'}})).data
  pass(agentUpdated.status==='DISABLED','Agent 状态接口错误')
  const prompts=(await call('GET','/admin/prompts',{token:root.access_token})).data
  const prompt=(await call('POST','/admin/prompts',{token:root.access_token,body:{name:`test_prompt_${Date.now()}`,description:'前端接口测试'}})).data
  const promptVersion=(await call('POST',`/admin/prompts/${prompt.id}/versions`,{token:root.access_token,body:{content:'测试 Prompt 内容'}})).data
  const promptVersionRead=(await call('GET',`/admin/prompts/${prompt.id}/versions/${promptVersion.version}`,{token:root.access_token})).data
  const promptTest=(await call('POST',`/admin/prompts/${prompt.id}:test`,{token:root.access_token,body:{input:{message:'测试'},sample_data:'MASKED'}})).data
  const published=(await call('POST',`/admin/prompts/${prompt.id}/versions/${promptVersion.version}:publish`,{token:root.access_token})).data
  const rolled=(await call('POST',`/admin/prompts/${prompt.id}/versions/${promptVersion.version}:rollback`,{token:root.access_token})).data
  pass(prompts.items.length>=1 && promptVersionRead.content && promptTest.output && published.status==='PUBLISHED' && rolled.status==='ROLLED_BACK','Prompt 全流程错误')
  const tools=(await call('GET','/admin/tools',{token:root.access_token})).data
  const toolUpdated=(await call('PATCH',`/admin/tools/${tools.items[0].id}`,{token:root.access_token,body:{enabled:true,timeout_ms:6000,retry_limit:2}})).data
  pass(toolUpdated.timeout_ms===6000,'工具配置更新错误')
  const strategy=(await call('GET','/admin/strategies/current',{token:root.access_token})).data
  const strategyUpdated=(await call('PUT','/admin/strategies/current',{token:root.access_token,body:{planning_window_days:21,max_daily_planned_minutes:420,conflict_buffer_minutes:15}})).data
  pass(strategyUpdated.version===strategy.version+1,'策略版本未递增')

  const audits=(await call('GET','/admin/audit-logs',{token:root.access_token})).data
  const auditExport=(await call('POST','/admin/audit-logs:export',{token:root.access_token,body:{start_date:'2026-07-01',end_date:'2026-07-31',actor_id:null}})).data
  const runs=(await call('GET','/admin/agent-runs',{token:root.access_token})).data
  const runDetail=(await call('GET',`/admin/agent-runs/${runs.items[0].run_id}`,{token:root.access_token})).data
  const runExport=(await call('POST','/admin/agent-runs:export',{token:root.access_token,body:{start_date:'2026-07-01',end_date:'2026-07-31'}})).data
  pass(audits.items.length>=1 && auditExport.status==='PENDING' && Array.isArray(runDetail.events) && runExport.status==='PENDING','日志接口错误')

  const channels=(await call('GET','/admin/notification-channels',{token:root.access_token})).data
  const channel=(await call('PATCH','/admin/notification-channels/WECHAT_OFFICIAL_ACCOUNT',{token:root.access_token,body:{enabled:true,app_id:'wx-test-app',app_secret:'secret-1234'}})).data
  const channelTest=(await call('POST','/admin/notification-channels/WECHAT_OFFICIAL_ACCOUNT:test',{token:root.access_token,body:{target:'usr_alice'}})).data
  pass(channels.items.length===2 && channel.app_secret_masked.endsWith('1234') && channelTest.delivery_status==='SENT','通知渠道接口错误')
  const templates=(await call('GET','/admin/message-templates',{token:root.access_token})).data
  const template=(await call('POST','/admin/message-templates',{token:root.access_token,body:{channel:'WECHAT_OFFICIAL_ACCOUNT',scene:'TASK_REMINDER',subject:'测试模板',body:'测试内容'}})).data
  const templateUpdated=(await call('PATCH',`/admin/message-templates/${template.id}`,{token:root.access_token,body:{subject:'测试模板-更新',status:'ENABLED'}})).data
  pass(templates.items.length>=1 && templateUpdated.subject.endsWith('更新'),'消息模板接口错误')
  const metrics=(await call('GET','/admin/metrics/summary?period=WEEKLY',{token:root.access_token})).data
  const trends=(await call('GET','/admin/metrics/trends?metric=task_completion_rate',{token:root.access_token})).data
  const interventions=(await call('GET','/admin/metrics/interventions',{token:root.access_token})).data
  pass(metrics.sample_size===128 && trends.points.length===7 && interventions.items.length>=1,'后台指标接口错误')

  // 唯一超管转移放在最后，避免影响其他超级管理员接口
  const transfer=(await call('POST','/admin/super-admin:transfer',{token:root.access_token,headers:{'Idempotency-Key':crypto.randomUUID()},body:{target_admin_user_id:'usr_admin',current_password:'123456',reason:'自动测试'}})).data
  pass(transfer.previous_super_admin_id==='usr_root' && transfer.new_super_admin_id==='usr_admin' && transfer.reauthentication_required===true,'超管转移返回结果不完整')
  await call('POST','/auth/logout',{token:alice.access_token})

  const missed=FRONTEND_ROUTE_IDS.filter(routeId=>!app.routeHits.has(routeId))
  assert.deepEqual(missed,[],`以下前端接口未覆盖：${missed.join(', ')}`)
  console.log(`\nPASS: ${FRONTEND_ROUTE_IDS.length}/${FRONTEND_ROUTE_IDS.length} 个前端 API 操作已全部调用`)
  console.log(`PASS: ${checks} 项关键字段与业务结果断言通过`)
  console.log('PASS: JWT、If-Match、Idempotency-Key、分页、指标和 SSE 均已验证')
} finally {
  await app.stop()
}

function addHoursForTest(hours){return new Date(Date.UTC(2026,6,20,hours,0,0)).toISOString()}
