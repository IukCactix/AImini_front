import http from 'node:http'
import { randomUUID, createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'

const API_PREFIX = '/api/v1'
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const nowIso = () => new Date().toISOString()
const dateOnly = (offsetDays = 0) => {
  const d = new Date(); d.setDate(d.getDate() + offsetDays); return d.toISOString().slice(0, 10)
}
const id = prefix => `${prefix}_${randomUUID().replaceAll('-', '').slice(0, 12)}`
const clone = value => structuredClone(value)
function page(items, query = {}) {
  const limit = Math.min(100, Math.max(1, Number(query.limit || 20)))
  const start = Math.max(0, Number(query.cursor || 0))
  const selected = items.slice(start, start + limit)
  const next = start + selected.length
  return { items: selected, next_cursor: next < items.length ? String(next) : null, has_more: next < items.length }
}
const addMinutes = (isoValue, minutes) => new Date(new Date(isoValue).getTime() + minutes * 60000).toISOString()
const addHours = (hours) => new Date(Date.now() + hours * 3600000).toISOString()
const addDays = (days) => new Date(Date.now() + days * 86400000).toISOString()

export const FRONTEND_ROUTE_IDS = [
  'auth.login','auth.register','auth.refresh','auth.logout','auth.me','auth.password','auth.wechat.create','auth.wechat.get','auth.wechat.verify',
  'agent.sessions.create','agent.sessions.list','agent.sessions.get','agent.stream','agent.runs.get','agent.runs.events','agent.runs.cancel','agent.feedback',
  'plans.get','plans.update','plans.validate','plans.execute','plans.reject',
  'dashboard.overview','dashboard.calendar',
  'tasks.list','tasks.create','tasks.get','tasks.update','tasks.calendar.update','tasks.schedule','tasks.progress','tasks.start','tasks.complete','tasks.postpone','tasks.delete','tasks.activities','tasks.batch.complete','tasks.batch.delete',
  'proposals.get','proposals.execute','proposals.reject',
  'reminders.list','reminders.create-options','reminders.create','reminders.update','reminders.delete','notifications.list','notifications.read','deliveries.list','channels.available',
  'reports.generate','reports.list','reports.get','user.profile.get','user.profile.update','user.preferences.get','user.preferences.update',
  'admin.admins.list','admin.admins.promote','admin.admins.scopes','admin.admins.demote','admin.super.transfer','admin.roles.get','admin.roles.update',
  'admin.users.list','admin.users.create','admin.users.get','admin.users.update','admin.users.status','admin.orgs.list','admin.orgs.create','admin.orgs.update','admin.orgs.delete',
  'admin.agents.list','admin.agents.status','admin.prompts.list','admin.prompts.create','admin.prompt.version.create','admin.prompt.version.get','admin.prompt.test','admin.prompt.publish','admin.prompt.rollback','admin.tools.list','admin.tools.update','admin.strategy.get','admin.strategy.update',
  'admin.audit.list','admin.audit.export','admin.runs.list','admin.runs.get','admin.runs.export','admin.channels.list','admin.channels.update','admin.channels.test','admin.templates.list','admin.templates.create','admin.templates.update','admin.metrics.summary','admin.metrics.trends','admin.metrics.interventions',
]

function taskSeed(index, title, status, priority, startHours, duration, progress, overdue = false) {
  const start = addHours(startHours)
  const end = addMinutes(start, duration)
  return {
    id: `tsk_${String(index).padStart(3, '0')}`,
    title,
    description: `${title} 的详细说明`,
    status,
    progress,
    priority,
    visibility: 'PRIVATE',
    planned_start_at: start,
    planned_end_at: end,
    deadline_at: overdue ? addHours(-2) : addMinutes(end, 240),
    estimated_minutes: duration,
    actual_minutes: status === 'DONE' ? Math.max(5, duration - 10) : null,
    overdue,
    source: index <= 4 ? 'AI_PLAN' : 'MANUAL',
    owner_id: 'usr_alice',
    version: 1,
    created_at: addDays(-3),
    updated_at: nowIso(),
  }
}

function createSeedState() {
  const users = new Map([
    ['usr_alice',{id:'usr_alice',username:'alice',password:'123456',display_name:'Alice',role:'USER',org_id:'org_dev',status:'ENABLED',timezone:'Asia/Shanghai',permissions:['task:read','task:write'],created_at:addDays(-60)}],
    ['usr_admin',{id:'usr_admin',username:'admin',password:'123456',display_name:'Admin Chen',role:'ADMIN',org_id:'org_dev',status:'ENABLED',timezone:'Asia/Shanghai',permissions:['task:read:org','user:manage'],created_at:addDays(-90),org_ids:['org_dev']}],
    ['usr_root',{id:'usr_root',username:'root',password:'123456',display_name:'Root Owner',role:'SUPER_ADMIN',org_id:null,status:'ENABLED',timezone:'Asia/Shanghai',permissions:['*'],created_at:addDays(-120),org_ids:[]}],
    ['usr_bob',{id:'usr_bob',username:'bob',password:'123456',display_name:'Bob',role:'USER',org_id:'org_dev',status:'ENABLED',timezone:'Asia/Shanghai',permissions:['task:read','task:write'],created_at:addDays(-30)}],
  ])
  const tasksArray = [
    taskSeed(1,'整理培训材料','IN_PROGRESS','HIGH',2,120,45),
    taskSeed(2,'完成培训汇报 PPT','PENDING','HIGH',5,120,0),
    taskSeed(3,'评审修改','PENDING','MEDIUM',28,90,0),
    taskSeed(4,'最终彩排','PENDING','MEDIUM',52,60,0),
    taskSeed(5,'提交周报','DONE','LOW',-28,45,100),
    taskSeed(6,'修复登录异常','IN_PROGRESS','HIGH',-6,90,70,true),
    {...taskSeed(7,'尚未排期的需求梳理','PENDING','LOW',12,60,0),description:null,planned_start_at:null,planned_end_at:null,deadline_at:null,estimated_minutes:null},
  ]
  const tasks = new Map(tasksArray.map(task => [task.id, task]))
  const activities = new Map(tasksArray.map(task => [task.id,[{
    id:id('log'),task_id:task.id,action:'CREATED',operator_type:task.source==='AI_PLAN'?'AGENT':'USER',operator_id:task.source==='AI_PLAN'?'run_seed':'usr_alice',before:null,after:{title:task.title},created_at:task.created_at,
  }]]))
  const seedRun = {
    run_id:'run_seed',session_id:'ses_seed',status:'SUCCEEDED',intent:'TASK_PLAN',result:{plan_id:'pln_seed'},error:null,started_at:addHours(-3),completed_at:addHours(-3),user_id:'usr_alice',
  }
  const seedEvents = [
    {event_id:'evt_seed_001',event:'run.started',sequence:1,occurred_at:addHours(-3),intent_hint:'TASK_PLAN',payload:{run_id:'run_seed',status:'RUNNING'}},
    {event_id:'evt_seed_002',event:'plan.ready',sequence:2,occurred_at:addHours(-3),intent_hint:'TASK_PLAN',payload:{plan_id:'pln_seed'}},
  ]
  return {
    users,
    accessTokens:new Map(),
    refreshTokens:new Map(),
    challenges:new Map(),
    tasks,
    activities,
    plans:new Map(),
    sessions:new Map([['ses_seed',{id:'ses_seed',scene:'TASK_ASSISTANT',status:'ACTIVE',last_run_id:'run_seed',created_at:addHours(-4),updated_at:addHours(-3),owner_id:'usr_alice'}]]),
    runs:new Map([['run_seed',seedRun]]),
    runEvents:new Map([['run_seed',seedEvents]]),
    proposals:new Map([['act_seed',{id:'act_seed',type:'UPDATE_TASK',status:'PENDING_CONFIRMATION',target_id:'tsk_001',target_version:1,before:{priority:'HIGH'},after:{priority:'MEDIUM'},risk_level:'LOW',expires_at:addHours(2),owner_id:'usr_alice'}]]),
    reminders:new Map([['rem_001',{id:'rem_001',task_id:'tsk_002',lead_minutes:15,channels:['IN_APP'],status:'ACTIVE',trigger_at:addHours(4),version:1,created_at:addDays(-1)}]]),
    notifications:new Map([
      ['ntf_001',{id:'ntf_001',type:'PLAN_READY',title:'计划已生成',content:'新人培训汇报计划草案已准备完成',related_type:'PLAN',related_id:'pln_seed',read_at:null,created_at:addHours(-1)}],
      ['ntf_003',{id:'ntf_003',type:'SYSTEM',title:'系统通知',content:'这是无关联资源的系统通知',related_type:null,related_id:null,read_at:null,created_at:addHours(-0.2)}],
      ['ntf_002',{id:'ntf_002',type:'TASK_REMINDER',title:'任务即将开始',content:'完成培训汇报 PPT 将于今天开始',related_type:'TASK',related_id:'tsk_002',read_at:addHours(-0.5),created_at:addHours(-2)}],
    ]),
    deliveries:[
      {id:'dlv_002',reminder_id:'rem_001',channel:'IN_APP',status:'SENT',attempt_count:1,last_attempt_at:addHours(-1),failure_reason:null},
      {id:'dlv_003',reminder_id:'rem_001',channel:'WECHAT_OFFICIAL_ACCOUNT',status:'PENDING',attempt_count:0,last_attempt_at:null,failure_reason:null},
    ],
    reports:new Map([['rpt_001',{id:'rpt_001',period:'WEEKLY',start_date:dateOnly(-7),end_date:dateOnly(),status:'READY',metrics:{completed_count:8,overdue_count:1,completion_rate:0.8,avg_actual_minutes:95},summary_text:'本周共完成 8 项任务，整体完成率 80%。建议减少临时任务插入并提前处理评审依赖。',created_at:addHours(-5)}]]),
    preferences:new Map([['usr_alice',{work_days:[1,2,3,4,5],work_start_time:'09:00',work_end_time:'18:00',default_lead_minutes:15,preferred_channels:['IN_APP']}]]),
    organizations:[{id:'org_root',name:'总公司',parent_id:null,path:'org_root',created_at:addDays(-180),children:[{id:'org_dev',name:'研发部',parent_id:'org_root',path:'org_root/org_dev',created_at:addDays(-150),children:[{id:'org_ai',name:'算法组',parent_id:'org_dev',path:'org_root/org_dev/org_ai',created_at:addDays(-90),children:[]}]},{id:'org_product',name:'产品部',parent_id:'org_root',path:'org_root/org_product',created_at:addDays(-140),children:[]}]}],
    agents:[
      {id:'agt_planner',name:'planner',status:'ENABLED',description:'任务拆解与排期 Agent'},
      {id:'agt_query',name:'query_assistant',status:'ENABLED',description:'查询与总结 Agent'},
      {id:'agt_review',name:'reviewer',status:'ENABLED',description:'复盘 Agent'},
    ],
    prompts:new Map([['prm_planner',{id:'prm_planner',name:'planner',description:'任务拆解 Prompt',latest_version:2,published_version:1}]]),
    promptVersions:new Map([
      ['prm_planner:1',{version:1,content:'你是任务拆解助手。',status:'PUBLISHED',created_at:addDays(-10)}],
      ['prm_planner:2',{version:2,content:'你是高级任务拆解助手，请生成依赖和排期。',status:'DRAFT',created_at:addDays(-2)}],
    ]),
    tools:[
      {id:'tool_tasks',name:'query_tasks',path:'/internal/v1/tools/tasks',enabled:true,timeout_ms:5000,retry_limit:1},
      {id:'tool_schedule',name:'query_schedules',path:'/internal/v1/tools/schedules',enabled:true,timeout_ms:5000,retry_limit:1},
      {id:'tool_conflicts',name:'check_conflicts',path:'/internal/v1/tools/conflicts:check',enabled:true,timeout_ms:5000,retry_limit:1},
    ],
    strategy:{version:3,planning_window_days:14,max_daily_planned_minutes:480,conflict_buffer_minutes:10,published_at:addDays(-5)},
    channels:new Map([
      ['IN_APP',{code:'IN_APP',enabled:true,app_id:null,app_secret_masked:null}],
      ['WECHAT_OFFICIAL_ACCOUNT',{code:'WECHAT_OFFICIAL_ACCOUNT',enabled:true,app_id:'wx1234567890',app_secret_masked:'****9f2a'}],
    ]),
    templates:new Map([['tpl_001',{id:'tpl_001',channel:'IN_APP',scene:'TASK_REMINDER',subject:'任务提醒：{{task_title}}',body:'您的任务「{{task_title}}」将于 {{start_time}} 开始',status:'ENABLED'}]]),
    audits:[
      {id:'audit_001',actor_id:'usr_root',action:'PROMPT_PUBLISH',target_type:'PROMPT',target_id:'prm_planner',created_at:addHours(-6)},
      {id:'audit_002',actor_id:'usr_alice',action:'TASK_UPDATE',target_type:'TASK',target_id:'tsk_001',created_at:addHours(-2)},
    ],
    interventions:[{id:'itv_001',run_id:'run_seed',proposal_id:'act_seed',intervention_type:'USER_EDITED_PLAN',created_at:addHours(-3)}],
    idempotency:new Map(),
  }
}

function compilePattern(pattern) {
  const keys = []
  let source = '^'
  for (let i = 0; i < pattern.length;) {
    const char = pattern[i]
    if (char === ':' && (i === 0 || pattern[i - 1] === '/')) {
      let j = i + 1
      while (j < pattern.length && /[A-Za-z0-9_]/.test(pattern[j])) j += 1
      keys.push(pattern.slice(i + 1, j))
      source += '([^/]+?)'
      i = j
    } else {
      source += /[.*+?^${}()|[\]\\]/.test(char) ? `\\${char}` : char
      i += 1
    }
  }
  return { regex:new RegExp(`${source}$`), keys }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', chunk => chunks.push(chunk))
    req.on('end', () => {
      if (!chunks.length) return resolve(null)
      const text = Buffer.concat(chunks).toString('utf8')
      try { resolve(JSON.parse(text)) } catch { reject(Object.assign(new Error('请求体不是合法 JSON'), { status:400, code:'VALIDATION_ERROR' })) }
    })
    req.on('error', reject)
  })
}

function publicUser(user) {
  const data_scope = user.role === 'SUPER_ADMIN' ? {type:'ALL'} : user.role === 'ADMIN' ? {type:'ORG',org_ids:user.org_ids ?? []} : {type:'SELF'}
  return {id:user.id,display_name:user.display_name,role:user.role,permissions:user.permissions,data_scope,org_id:user.org_id ?? null,timezone:user.timezone}
}
function adminUser(user) {
  const result = {id:user.id,username:user.username,display_name:user.display_name,role:user.role,org_id:user.org_id ?? null,status:user.status,created_at:user.created_at}
  if (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') result.org_ids = user.org_ids ?? []
  return result
}
function stripOwner(value) { const result = clone(value); delete result.owner_id; return result }
function checkVersion(resource, ifMatch) {
  if (ifMatch == null) throw apiError(400,'VALIDATION_ERROR','缺少 If-Match 请求头',[{field:'If-Match',reason:'required'}])
  const expected = String(resource.version ?? 0)
  const provided = String(ifMatch).replaceAll('"','')
  if (provided !== expected) throw apiError(409,'VERSION_CONFLICT','资源已被修改，请刷新后重试',[{field:'version',reason:`expected ${provided}, actual ${expected}`}])
}
function apiError(status, code, message, details = []) { return Object.assign(new Error(message), {status,code,details}) }
function required(body, fields) {
  const missing = fields.filter(field => body?.[field] === undefined || body?.[field] === null || body?.[field] === '')
  if (missing.length) throw apiError(400,'VALIDATION_ERROR','请求参数不完整',missing.map(field=>({field,reason:'required'})))
}
function requireNonEmptyArray(body, field) {
  if (!Array.isArray(body?.[field]) || body[field].length === 0) throw apiError(400,'VALIDATION_ERROR',`${field} 至少包含一项`,[{field,reason:'non_empty_array_required'}])
}
function requireIdempotency(req) {
  const key = req.headers['idempotency-key']
  if (!key) throw apiError(400,'VALIDATION_ERROR','缺少 Idempotency-Key 请求头',[{field:'Idempotency-Key',reason:'required'}])
  return String(key)
}
function ensurePatchBody(body, allowedFields) {
  if (!body || !allowedFields.some(field => Object.prototype.hasOwnProperty.call(body,field))) throw apiError(400,'VALIDATION_ERROR','PATCH 请求至少包含一个可修改字段')
}
function validateDateRange(start, end, startField='start_at', endField='end_at') {
  if (!start || !end || Number.isNaN(Date.parse(start)) || Number.isNaN(Date.parse(end)) || Date.parse(end) <= Date.parse(start)) {
    throw apiError(400,'VALIDATION_ERROR','时间范围无效',[{field:startField,reason:'must_be_before_end'},{field:endField,reason:'must_be_after_start'}])
  }
}
function hashPlan(plan) { return `sha256:${createHash('sha256').update(JSON.stringify(plan.items)).digest('hex')}` }

function createRouter(state, routeHits) {
  const routes = []
  const add = (method, pattern, routeId, options, handler) => {
    if (typeof options === 'function') { handler = options; options = {} }
    routes.push({method,pattern,routeId,options,handler,score:pattern.replace(/\/:[A-Za-z0-9_]+/g,'/').length,...compilePattern(pattern)})
  }
  const userTask = (taskId, user) => {
    const task = state.tasks.get(taskId)
    if (!task || task.owner_id !== user.id) throw apiError(404,'RESOURCE_NOT_FOUND','任务不存在')
    return task
  }
  const requireAdmin = user => { if (!['ADMIN','SUPER_ADMIN'].includes(user.role)) throw apiError(403,'PERMISSION_DENIED','需要管理角色') }
  const requireRoot = user => { if (user.role !== 'SUPER_ADMIN') throw apiError(403,'SUPER_ADMIN_REQUIRED','仅超级管理员可操作') }
  const findOrg = (nodes, orgId) => { for (const node of nodes) { if (node.id === orgId) return node; const child = findOrg(node.children ?? [], orgId); if (child) return child } return null }
  const deleteOrg = (nodes, orgId) => { const index = nodes.findIndex(item => item.id === orgId); if (index >= 0) return nodes.splice(index,1)[0]; for (const node of nodes) { const value = deleteOrg(node.children ?? [],orgId); if (value) return value } return null }

  add('POST',`${API_PREFIX}/auth/login`,'auth.login',async ({body}) => {
    required(body,['username','password'])
    const user = [...state.users.values()].find(item => item.username === body?.username)
    if (!user || user.password !== body?.password || user.status !== 'ENABLED') throw apiError(401,'AUTH_REQUIRED','用户名或密码错误')
    const access_token = `mock-access-${user.username}-${randomUUID()}`
    const refresh_token = `mock-refresh-${user.username}-${randomUUID()}`
    state.accessTokens.set(access_token,user.id); state.refreshTokens.set(refresh_token,user.id)
    return {status:200,data:{access_token,expires_in:7200,refresh_token,user:publicUser(user)}}
  })
  add('POST',`${API_PREFIX}/auth/register`,'auth.register',async ({body}) => {
    required(body,['username','password','display_name'])
    const username = String(body.username).trim()
    const password = String(body.password)
    const display_name = String(body.display_name).trim()
    const email = body.email == null || String(body.email).trim() === '' ? null : String(body.email).trim().toLowerCase()
    const timezone = body.timezone == null || String(body.timezone).trim() === '' ? 'Asia/Shanghai' : String(body.timezone).trim()
    if (username.length < 1 || username.length > 64) throw apiError(400,'VALIDATION_ERROR','用户名需为 1-64 个字符',[{field:'username',reason:'length'}])
    if (password.length < 8 || password.length > 64) throw apiError(400,'VALIDATION_ERROR','密码需为 8-64 个字符',[{field:'password',reason:'length'}])
    if (display_name.length < 1 || display_name.length > 64) throw apiError(400,'VALIDATION_ERROR','展示名称需为 1-64 个字符',[{field:'display_name',reason:'length'}])
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw apiError(400,'VALIDATION_ERROR','邮箱格式不正确',[{field:'email',reason:'invalid_format'}])
    if ([...state.users.values()].some(item => item.username === username)) throw apiError(400,'VALIDATION_ERROR','用户名已存在',[{field:'username',reason:'already_exists'}])
    if (email && [...state.users.values()].some(item => item.email === email)) throw apiError(400,'VALIDATION_ERROR','邮箱已被注册',[{field:'email',reason:'already_exists'}])
    const user = {
      id:id('usr'),username,password,display_name,email,role:'USER',org_id:null,status:'ENABLED',timezone,
      permissions:['profile:read','profile:write','task:read','task:write','plan:execute','reminder:read','reminder:write','report:read','report:generate'],
      created_at:nowIso(),
    }
    state.users.set(user.id,user)
    state.preferences.set(user.id,{work_days:[1,2,3,4,5],work_start_time:'09:00',work_end_time:'18:00',default_lead_minutes:15,preferred_channels:['IN_APP']})
    const access_token = `mock-access-${user.username}-${randomUUID()}`
    const refresh_token = `mock-refresh-${user.username}-${randomUUID()}`
    state.accessTokens.set(access_token,user.id); state.refreshTokens.set(refresh_token,user.id)
    return {status:201,data:{access_token,expires_in:7200,refresh_token,user:publicUser(user)}}
  })
  add('POST',`${API_PREFIX}/auth/refresh`,'auth.refresh',async ({body}) => {
    required(body,['refresh_token'])
    const userId = state.refreshTokens.get(body?.refresh_token)
    if (!userId) throw apiError(401,'AUTH_REQUIRED','刷新令牌无效')
    const user = state.users.get(userId)
    const access_token = `mock-access-${user.username}-${randomUUID()}`
    const refresh_token = `mock-refresh-${user.username}-${randomUUID()}`
    state.accessTokens.set(access_token,user.id); state.refreshTokens.set(refresh_token,user.id)
    return {data:{access_token,expires_in:7200,refresh_token}}
  })
  add('POST',`${API_PREFIX}/auth/logout`,'auth.logout',{auth:true},async () => ({status:204}))
  add('GET',`${API_PREFIX}/auth/me`,'auth.me',{auth:true},async ({user}) => ({data:publicUser(user)}))
  add('POST',`${API_PREFIX}/auth/password`,'auth.password',{auth:true},async ({user,body}) => {
    required(body,['old_password','new_password'])
    if (user.password !== body?.old_password) throw apiError(400,'VALIDATION_ERROR','当前密码错误')
    if (String(body?.new_password ?? '').length < 6) throw apiError(400,'VALIDATION_ERROR','新密码至少 6 位')
    user.password = body.new_password
    return {status:204}
  })
  add('POST',`${API_PREFIX}/auth/wechat/challenges`,'auth.wechat.create',async ({origin}) => {
    const challenge_id = id('wxc'); const expires_at = addMinutes(nowIso(),5)
    state.challenges.set(challenge_id,{status:'PENDING',expires_at,polls:0})
    return {status:201,data:{challenge_id,qr_code_url:`${origin}/mock-qrcode.svg`,expires_at}}
  })
  add('GET',`${API_PREFIX}/auth/wechat/challenges/:id`,'auth.wechat.get',async ({params}) => {
    const challenge = state.challenges.get(params.id); if (!challenge) throw apiError(404,'RESOURCE_NOT_FOUND','挑战不存在')
    challenge.polls += 1; if (challenge.polls >= 2) challenge.status = 'SCANNED'
    return {data:{status:challenge.status,expires_at:challenge.expires_at}}
  })
  add('POST',`${API_PREFIX}/auth/wechat/challenges/:id/verify`,'auth.wechat.verify',async ({params,body}) => {
    const challenge = state.challenges.get(params.id)
    required(body,['code'])
    if (!challenge || body?.code !== '123456') throw apiError(400,'VALIDATION_ERROR','验证码错误')
    const user = state.users.get('usr_alice'); challenge.status = 'CONFIRMED'
    const access_token=`mock-access-alice-${randomUUID()}`; const refresh_token=`mock-refresh-alice-${randomUUID()}`
    state.accessTokens.set(access_token,user.id); state.refreshTokens.set(refresh_token,user.id)
    return {data:{access_token,expires_in:7200,refresh_token,user:publicUser(user)}}
  })

  add('POST',`${API_PREFIX}/agent/sessions`,'agent.sessions.create',{auth:true},async ({user,body}) => {
    required(body,['scene']); if(body.scene!=='TASK_ASSISTANT')throw apiError(400,'VALIDATION_ERROR','scene 仅支持 TASK_ASSISTANT'); const session = {id:id('ses'),scene:body.scene,status:'ACTIVE',last_run_id:null,created_at:nowIso(),updated_at:nowIso(),owner_id:user.id}
    state.sessions.set(session.id,session); return {status:201,data:stripOwner(session)}
  })
  add('GET',`${API_PREFIX}/agent/sessions`,'agent.sessions.list',{auth:true},async ({user,query}) => ({data:page([...state.sessions.values()].filter(item=>item.owner_id===user.id&&(!query.status||item.status===query.status)).map(stripOwner),query)}))
  add('GET',`${API_PREFIX}/agent/sessions/:id`,'agent.sessions.get',{auth:true},async ({user,params}) => {
    const session=state.sessions.get(params.id); if(!session||session.owner_id!==user.id) throw apiError(404,'RESOURCE_NOT_FOUND','会话不存在')
    const recent_run_ids=[...state.runs.values()].filter(run=>run.session_id===session.id).map(run=>run.run_id).slice(-10)
    return {data:{...stripOwner(session),recent_run_ids}}
  })
  add('POST',`${API_PREFIX}/agent/sessions/:id/messages:stream`,'agent.stream',{auth:true,sse:true},async ({user,params,body,res}) => {
    const session=state.sessions.get(params.id); if(!session||session.owner_id!==user.id) throw apiError(404,'RESOURCE_NOT_FOUND','会话不存在')
    required(body,['message','client_message_id'])
    if(String(body.message).length>2000)throw apiError(400,'VALIDATION_ERROR','message 最多 2000 字符')
    const run_id=id('run'); const message=String(body?.message ?? '')
    const isChange=/改到|删除|调整|延期|变更/.test(message)
    const isReview=/周报|月报|复盘|总结/.test(message)
    const isQuery=/几个任务|完成了|查询|日程|多少任务|查看/.test(message)
    const isChat=/你好|您好|聊聊|聊天|在吗|谢谢/.test(message)
    const requestedHint=['TASK_PLAN','QUERY','TASK_CHANGE','REVIEW','CHAT'].includes(body?.intent_hint) ? body.intent_hint : null
    const detectedIntent=requestedHint || (isChange?'TASK_CHANGE':isReview?'REVIEW':isQuery?'QUERY':isChat?'CHAT':'TASK_PLAN')
    const run={run_id,session_id:session.id,status:'RUNNING',intent:detectedIntent,result:null,error:null,started_at:nowIso(),completed_at:null,user_id:user.id}
    state.runs.set(run_id,run); state.runEvents.set(run_id,[]); session.last_run_id=run_id; session.updated_at=nowIso()
    const events=[]; let sequence=0
    const push=(event,payload)=>{ sequence+=1; const base={event_id:`evt_${run_id}_${String(sequence).padStart(3,'0')}`,run_id,session_id:session.id,sequence,occurred_at:nowIso(),intent_hint:run.intent,payload}; events.push({event,base}); state.runEvents.get(run_id).push({event_id:base.event_id,event,sequence,occurred_at:base.occurred_at,intent_hint:run.intent,payload}) }
    push('run.started',{run_id,status:'RUNNING'}); push('run.status',{stage:'PARSING',message:'正在识别意图'})
    if (detectedIntent==='TASK_PLAN') {
      push('intent.parsed',{intent:'TASK_PLAN',intent_hint:'TASK_PLAN',missing_fields:[],confidence_level:'HIGH',goal:'新人培训汇报',deadline_at:addDays(5),priority:'HIGH',subtask_count:4})
      const planId=id('pln'); const base=Date.now()+2*3600000; const titles=['整理培训材料','完成 PPT 初稿','评审修改','最终彩排']
      const items=titles.map((title,index)=>({client_item_id:`item_${index+1}`,title,description:'',priority:index<2?'HIGH':'MEDIUM',planned_start_at:new Date(base+index*3*3600000).toISOString(),planned_end_at:new Date(base+(index*3+2)*3600000).toISOString(),deadline_at:new Date(base+(index*3+2)*3600000).toISOString(),estimated_minutes:120,dependency_client_item_ids:index===0?[]:[`item_${index}`],reminders:[{lead_minutes:15,repeat_count:1,channels:['IN_APP']}]}))
      const conflict={id:id('cft'),type:'TIME_OVERLAP',plan_item_id:'item_2',conflict_resource_id:'sch_weekly',severity:'BLOCKING',message:'与周例会重叠',suggestions:[{start_at:new Date(base+5*3600000).toISOString(),end_at:new Date(base+7*3600000).toISOString(),reason:'移动到下午空闲时段'}],resolution:null,ignore_reason:null}
      const plan={id:planId,status:'DRAFT',version:1,content_hash:null,original_text:message,modified_by_user:false,expires_at:addDays(1),items,conflicts:[conflict],summary:{task_count:4,schedule_block_count:4,reminder_count:4},owner_id:user.id}
      state.plans.set(planId,plan); run.result={plan_id:planId}; push('plan.ready',{plan_id:planId,version:1,summary:plan.summary}); push('run.completed',{final_message:'计划草案已生成，请进入预览确认。'})
    } else if (detectedIntent==='TASK_CHANGE') {
      push('intent.parsed',{intent:'TASK_CHANGE',intent_hint:'TASK_CHANGE',missing_fields:[],confidence_level:'HIGH'})
      const proposalId=id('act'); const task=state.tasks.get('tsk_001'); const proposal={id:proposalId,type:'UPDATE_TASK',status:'PENDING_CONFIRMATION',target_id:task.id,target_version:task.version,before:{planned_start_at:task.planned_start_at},after:{planned_start_at:addHours(6)},risk_level:'MEDIUM',expires_at:addHours(1),owner_id:user.id}; state.proposals.set(proposalId,proposal); run.result={proposal_id:proposalId}; push('action.proposed',{proposal_id:proposalId,type:'UPDATE_TASK',summary:'将第一个任务调整到下午'}); push('run.completed',{final_message:'已生成变更提案，确认后由后端执行。'})
    } else if (detectedIntent==='REVIEW') {
      push('intent.parsed',{intent:'REVIEW',intent_hint:'REVIEW',missing_fields:[],confidence_level:'HIGH'}); push('text.delta',{delta:'本周完成率 80%，共完成 8 项任务。'}); push('report.ready',{report_id:'rpt_001'}); push('run.completed',{final_message:'复盘已经生成。'})
    } else if (detectedIntent==='CHAT') {
      push('intent.parsed',{intent:'CHAT',intent_hint:'CHAT',missing_fields:[],confidence_level:'HIGH'}); push('text.delta',{delta:'你好，我会继续在当前页面和你对话。你可以描述目标、查询任务、修改安排或生成复盘。'}); push('run.completed',{final_message:'我们可以继续聊。'})
    } else {
      push('intent.parsed',{intent:'QUERY',intent_hint:'QUERY',missing_fields:[],confidence_level:'HIGH'}); push('text.delta',{delta:'当前共有 6 个任务，其中 2 个进行中。'}); push('run.completed',{final_message:'当前共有 6 个任务，其中 2 个进行中。'})
    }
    run.status='SUCCEEDED'; run.completed_at=nowIso()
    res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache','Connection':'keep-alive','X-Accel-Buffering':'no'})
    for (const {event,base} of events) { res.write(`id: ${base.event_id}\nevent: ${event}\ndata: ${JSON.stringify(base)}\n\n`); await sleep(15) }
    res.end(); return {handled:true}
  })
  add('GET',`${API_PREFIX}/agent/runs/:id`,'agent.runs.get',{auth:true},async ({user,params}) => {
    const run=state.runs.get(params.id); if(!run||run.user_id!==user.id) throw apiError(404,'RESOURCE_NOT_FOUND','Run 不存在')
    const data=clone(run); delete data.user_id; return {data}
  })
  add('GET',`${API_PREFIX}/agent/runs/:id/events`,'agent.runs.events',{auth:true},async ({user,params,query}) => {
    const run=state.runs.get(params.id); if(!run||run.user_id!==user.id) throw apiError(404,'RESOURCE_NOT_FOUND','Run 不存在')
    let items=clone(state.runEvents.get(params.id)??[]); if(query.after_event_id){const index=items.findIndex(item=>item.event_id===query.after_event_id); if(index>=0)items=items.slice(index+1)} return {data:page(items,query)}
  })
  add('POST',`${API_PREFIX}/agent/runs/:id/cancel`,'agent.runs.cancel',{auth:true},async ({user,params}) => { const run=state.runs.get(params.id); if(!run||run.user_id!==user.id) throw apiError(404,'RESOURCE_NOT_FOUND','Run 不存在'); if(!['SUCCEEDED','FAILED','CANCELLED'].includes(run.status))run.status='CANCELLED'; return {data:{run_id:run.run_id,status:run.status}} })
  add('POST',`${API_PREFIX}/agent/feedback`,'agent.feedback',{auth:true},async ({user,body}) => { required(body,['run_id','rating']); const run=state.runs.get(body.run_id);if(!run||run.user_id!==user.id)throw apiError(404,'RESOURCE_NOT_FOUND','Run 不存在');if(!['UP','DOWN'].includes(body?.rating)) throw apiError(400,'VALIDATION_ERROR','rating 非法'); return {status:204} })

  add('GET',`${API_PREFIX}/plans/:id`,'plans.get',{auth:true},async ({user,params}) => { const plan=state.plans.get(params.id); if(!plan||plan.owner_id!==user.id) throw apiError(404,'RESOURCE_NOT_FOUND','计划不存在'); return {data:stripOwner(plan)} })
  add('PATCH',`${API_PREFIX}/plans/:id`,'plans.update',{auth:true},async ({user,params,body,req}) => { ensurePatchBody(body,['items','conflict_resolutions']); const plan=state.plans.get(params.id); if(!plan||plan.owner_id!==user.id) throw apiError(404,'RESOURCE_NOT_FOUND','计划不存在'); checkVersion(plan,req.headers['if-match']); plan.items=body?.items??plan.items; const itemIds=new Set(plan.items.map(item=>item.client_item_id)); plan.conflicts=plan.conflicts.filter(conflict=>itemIds.has(conflict.plan_item_id)).map(conflict=>{const resolution=(body?.conflict_resolutions??[]).find(item=>item.conflict_id===conflict.id);return resolution?{...conflict,resolution:resolution.resolution,ignore_reason:resolution.ignore_reason??null}:conflict}); plan.summary={task_count:plan.items.length,schedule_block_count:plan.items.length,reminder_count:plan.items.reduce((total,item)=>total+(item.reminders?.length??0),0)}; plan.modified_by_user=true; plan.status='DRAFT'; plan.version+=1; plan.content_hash=null; return {data:stripOwner(plan)} })
  add('POST',`${API_PREFIX}/plans/:id:validate`,'plans.validate',{auth:true},async ({user,params,req}) => { const plan=state.plans.get(params.id); if(!plan||plan.owner_id!==user.id) throw apiError(404,'RESOURCE_NOT_FOUND','计划不存在'); checkVersion(plan,req.headers['if-match']); const blocking=plan.conflicts.filter(item=>item.severity==='BLOCKING'&&!item.resolution); if(blocking.length) throw apiError(400,'CONFLICT_NOT_RESOLVED','仍存在未处理冲突'); plan.status='READY'; plan.version+=1; plan.content_hash=hashPlan(plan); return {data:{id:plan.id,status:'READY',version:plan.version,content_hash:plan.content_hash,conflicts:plan.conflicts,summary:plan.summary}} })
  add('POST',`${API_PREFIX}/plans/:id:execute`,'plans.execute',{auth:true},async ({user,params,body,req}) => { const plan=state.plans.get(params.id); if(!plan||plan.owner_id!==user.id) throw apiError(404,'RESOURCE_NOT_FOUND','计划不存在'); const key=requireIdempotency(req); required(body,['content_hash','acknowledged']); if(body.acknowledged!==true)throw apiError(400,'VALIDATION_ERROR','acknowledged 必须为 true'); const idemKey=`${user.id}:plan:${plan.id}:${key}`; if(key&&state.idempotency.has(idemKey)) return {data:state.idempotency.get(idemKey)}; checkVersion(plan,req.headers['if-match']); if(plan.status!=='READY'||body?.content_hash!==plan.content_hash) throw apiError(409,'INVALID_STATE_TRANSITION','计划尚未准备执行'); const created_task_ids=[]; const created_schedule_block_ids=[]; const created_reminder_ids=[]; for(const item of plan.items){const taskId=id('tsk');const task={id:taskId,title:item.title,description:item.description??'',status:'PENDING',progress:0,priority:item.priority,visibility:'PRIVATE',planned_start_at:item.planned_start_at,planned_end_at:item.planned_end_at,deadline_at:item.deadline_at,estimated_minutes:item.estimated_minutes,actual_minutes:null,overdue:false,source:'AI_PLAN',owner_id:user.id,version:1,created_at:nowIso(),updated_at:nowIso()};state.tasks.set(taskId,task);state.activities.set(taskId,[]);created_task_ids.push(taskId);created_schedule_block_ids.push(id('sch'));for(const reminderSuggestion of item.reminders??[]){const reminderId=id('rem');state.reminders.set(reminderId,{id:reminderId,task_id:taskId,lead_minutes:reminderSuggestion.lead_minutes,repeat_count:reminderSuggestion.repeat_count??1,channels:reminderSuggestion.channels.filter(channel=>channel!=='EMAIL'),status:'ACTIVE',trigger_at:addMinutes(item.planned_start_at,-reminderSuggestion.lead_minutes),version:1,created_at:nowIso()});created_reminder_ids.push(reminderId)}} plan.status='EXECUTED'; const result={plan_id:plan.id,status:'EXECUTED',created_task_ids,created_schedule_block_ids,created_reminder_ids}; if(key)state.idempotency.set(idemKey,result); return {data:result} })
  add('POST',`${API_PREFIX}/plans/:id:reject`,'plans.reject',{auth:true},async ({user,params}) => { const plan=state.plans.get(params.id);if(!plan||plan.owner_id!==user.id)throw apiError(404,'RESOURCE_NOT_FOUND','计划不存在');plan.status='REJECTED';return{data:{plan_id:plan.id,status:'REJECTED'}} })

  add('GET',`${API_PREFIX}/dashboard/overview`,'dashboard.overview',{auth:true},async ({user}) => { const items=[...state.tasks.values()].filter(task=>task.owner_id===user.id&&task.status!=='CANCELLED'); return {data:{total:items.length,pending:items.filter(x=>x.status==='PENDING').length,in_progress:items.filter(x=>x.status==='IN_PROGRESS').length,done:items.filter(x=>x.status==='DONE').length,overdue:items.filter(x=>x.overdue).length}} })
  add('GET',`${API_PREFIX}/dashboard/calendar`,'dashboard.calendar',{auth:true},async ({user,query}) => { const view=query.view??'WEEK'; const date=query.date??dateOnly(); const daysCount=view==='DAY'?1:view==='WEEK'?7:30; const base=new Date(`${date}T00:00:00Z`); const days=[]; for(let i=0;i<daysCount;i++){const day=new Date(base.getTime()+i*86400000).toISOString().slice(0,10);const dayStart=Date.parse(`${day}T00:00:00+08:00`);const dayEnd=dayStart+86400000;const tasks=[...state.tasks.values()].filter(task=>{if(task.owner_id!==user.id||task.status==='CANCELLED'||!task.planned_start_at||!task.planned_end_at)return false;const start=Date.parse(task.planned_start_at);const end=Date.parse(task.planned_end_at);return Number.isFinite(start)&&Number.isFinite(end)&&start<dayEnd&&end>dayStart});const item={date:day,task_count:tasks.length,overdue_count:tasks.filter(t=>t.overdue).length};if(view!=='MONTH')item.tasks=tasks.map(t=>({id:t.id,title:t.title,status:t.status,planned_start_at:t.planned_start_at,planned_end_at:t.planned_end_at}));days.push(item)} return {data:{view,range_start:days[0].date,range_end:days.at(-1).date,days}} })
  add('GET',`${API_PREFIX}/tasks`,'tasks.list',{auth:true},async ({user,query}) => { let items=[...state.tasks.values()].filter(task=>task.owner_id===user.id&&task.status!=='CANCELLED'); if(query.status)items=items.filter(task=>task.status===query.status); if(query.priority)items=items.filter(task=>task.priority===query.priority); if(query.overdue!==undefined)items=items.filter(task=>String(task.overdue)===query.overdue); if(query.start_at)items=items.filter(task=>!task.planned_start_at||task.planned_start_at>=query.start_at); if(query.end_at)items=items.filter(task=>!task.planned_end_at||task.planned_end_at<=query.end_at); if(query.keyword)items=items.filter(task=>`${task.title} ${task.description??''}`.toLowerCase().includes(query.keyword.toLowerCase())); return {data:page(items,query)} })
  add('POST',`${API_PREFIX}/tasks`,'tasks.create',{auth:true},async ({user,body,req}) => { requireIdempotency(req);required(body,['title']);if((body.planned_start_at==null)!=(body.planned_end_at==null))throw apiError(400,'VALIDATION_ERROR','planned_start_at 与 planned_end_at 必须同时提供或同时为空');if(body.planned_start_at)validateDateRange(body.planned_start_at,body.planned_end_at,'planned_start_at','planned_end_at');const taskId=id('tsk');const task={id:taskId,title:String(body.title).trim(),description:body.description??null,status:'PENDING',progress:0,priority:body.priority??'MEDIUM',visibility:body.visibility??'PRIVATE',planned_start_at:body.planned_start_at??null,planned_end_at:body.planned_end_at??null,deadline_at:body.deadline_at??null,estimated_minutes:body.estimated_minutes??null,actual_minutes:null,overdue:false,source:'MANUAL',owner_id:user.id,version:1,created_at:nowIso(),updated_at:nowIso()};state.tasks.set(taskId,task);state.activities.set(taskId,[]);return{status:201,data:task} })
  add('GET',`${API_PREFIX}/tasks/:id`,'tasks.get',{auth:true},async ({user,params}) => ({data:userTask(params.id,user)}))
  add('PATCH',`${API_PREFIX}/tasks/:id`,'tasks.update',{auth:true},async ({user,params,body,req}) => { ensurePatchBody(body,['title','description','priority','visibility']); const task=userTask(params.id,user);checkVersion(task,req.headers['if-match']);for(const key of ['title','description','priority','visibility'])if(body?.[key]!==undefined)task[key]=body[key];task.version+=1;task.updated_at=nowIso();return{data:task} })
  add('PATCH',`${API_PREFIX}/tasks/:id/calendar`,'tasks.calendar.update',{auth:true},async ({user,params,body,req}) => { ensurePatchBody(body,['title','description','priority','planned_start_at','planned_end_at','deadline_at','estimated_minutes']); required(body,['title','priority']); if((body.planned_start_at==null)!=(body.planned_end_at==null))throw apiError(400,'VALIDATION_ERROR','planned_start_at 与 planned_end_at 必须同时提供或同时为空'); if(body.planned_start_at)validateDateRange(body.planned_start_at,body.planned_end_at,'planned_start_at','planned_end_at'); const task=userTask(params.id,user); checkVersion(task,req.headers['if-match']); if(task.status==='CANCELLED')throw apiError(409,'INVALID_STATE_TRANSITION','已取消任务不可编辑'); for(const key of ['title','description','priority','planned_start_at','planned_end_at','deadline_at','estimated_minutes'])if(body?.[key]!==undefined)task[key]=body[key]; task.version+=1; task.updated_at=nowIso(); return{data:task} })
  add('PATCH',`${API_PREFIX}/tasks/:id/schedule`,'tasks.schedule',{auth:true},async ({user,params,body,req}) => { required(body,['planned_start_at','planned_end_at']);validateDateRange(body.planned_start_at,body.planned_end_at,'planned_start_at','planned_end_at'); const task=userTask(params.id,user);checkVersion(task,req.headers['if-match']);task.planned_start_at=body.planned_start_at;task.planned_end_at=body.planned_end_at;task.version+=1;task.updated_at=nowIso();return{data:task} })
  add('PATCH',`${API_PREFIX}/tasks/:id/progress`,'tasks.progress',{auth:true},async ({user,params,body,req}) => { required(body,['progress']);if(!Number.isInteger(body.progress)||body.progress<0||body.progress>100)throw apiError(400,'VALIDATION_ERROR','progress 必须是 0-100 整数'); const task=userTask(params.id,user);checkVersion(task,req.headers['if-match']);task.progress=body.progress;task.actual_minutes=body.actual_minutes??task.actual_minutes;if(task.progress===100)task.status='DONE';else if(task.progress>0&&task.status==='PENDING')task.status='IN_PROGRESS';task.version+=1;task.updated_at=nowIso();return{data:task} })
  add('POST',`${API_PREFIX}/tasks/:id:start`,'tasks.start',{auth:true},async ({user,params}) => { const task=userTask(params.id,user);if(task.status!=='PENDING')throw apiError(409,'INVALID_STATE_TRANSITION','当前状态不可开始');task.status='IN_PROGRESS';task.version+=1;return{data:task} })
  add('POST',`${API_PREFIX}/tasks/:id:complete`,'tasks.complete',{auth:true},async ({user,params,body}) => { const task=userTask(params.id,user);if(!['PENDING','IN_PROGRESS'].includes(task.status))throw apiError(409,'INVALID_STATE_TRANSITION','当前状态不可完成');task.status='DONE';task.progress=100;task.actual_minutes=body?.actual_minutes??null;task.version+=1;return{data:task} })
  add('POST',`${API_PREFIX}/tasks/:id:postpone`,'tasks.postpone',{auth:true},async ({user,params,body}) => { required(body,['new_planned_start_at','new_planned_end_at','reason']);validateDateRange(body.new_planned_start_at,body.new_planned_end_at,'new_planned_start_at','new_planned_end_at'); const task=userTask(params.id,user);if(!body?.reason)throw apiError(400,'VALIDATION_ERROR','延期原因必填');task.planned_start_at=body.new_planned_start_at;task.planned_end_at=body.new_planned_end_at;task.version+=1;return{data:task} })
  add('DELETE',`${API_PREFIX}/tasks/:id`,'tasks.delete',{auth:true},async ({user,params,req}) => { const task=userTask(params.id,user);checkVersion(task,req.headers['if-match']);task.status='CANCELLED';task.version+=1;return{status:204} })
  add('GET',`${API_PREFIX}/tasks/:id/activities`,'tasks.activities',{auth:true},async ({user,params}) => { userTask(params.id,user);return{data:page(state.activities.get(params.id)??[])} })
  add('POST',`${API_PREFIX}/tasks:batch-complete`,'tasks.batch.complete',{auth:true},async ({user,body,req}) => { requireIdempotency(req);requireNonEmptyArray(body,'task_ids'); const succeeded_ids=[];const failed=[];for(const taskId of body?.task_ids??[]){const task=state.tasks.get(taskId);if(!task||task.owner_id!==user.id||!['PENDING','IN_PROGRESS'].includes(task.status))failed.push({task_id:taskId,code:'INVALID_STATE_TRANSITION'});else{task.status='DONE';task.progress=100;task.version+=1;succeeded_ids.push(taskId)}}return{data:{succeeded_ids,failed}} })
  add('POST',`${API_PREFIX}/tasks:batch-delete`,'tasks.batch.delete',{auth:true},async ({user,body,req}) => { requireIdempotency(req);requireNonEmptyArray(body,'task_ids'); const succeeded_ids=[];const failed=[];for(const taskId of body?.task_ids??[]){const task=state.tasks.get(taskId);if(!task||task.owner_id!==user.id)failed.push({task_id:taskId,code:'RESOURCE_NOT_FOUND'});else{task.status='CANCELLED';task.version+=1;succeeded_ids.push(taskId)}}return{data:{succeeded_ids,failed}} })

  add('GET',`${API_PREFIX}/action-proposals/:id`,'proposals.get',{auth:true},async ({user,params})=>{const proposal=state.proposals.get(params.id);if(!proposal||proposal.owner_id!==user.id)throw apiError(404,'RESOURCE_NOT_FOUND','提案不存在');return{data:stripOwner(proposal)}})
  add('POST',`${API_PREFIX}/action-proposals/:id:execute`,'proposals.execute',{auth:true},async ({user,params,req})=>{requireIdempotency(req);const proposal=state.proposals.get(params.id);if(!proposal||proposal.owner_id!==user.id)throw apiError(404,'RESOURCE_NOT_FOUND','提案不存在');const task=state.tasks.get(proposal.target_id);if(!task||task.version!==proposal.target_version)throw apiError(409,'VERSION_CONFLICT','目标资源已变化');Object.assign(task,proposal.after??{});task.version+=1;proposal.status='EXECUTED';return{data:{proposal_id:proposal.id,status:'EXECUTED',target_id:task.id,target_version:task.version}}})
  add('POST',`${API_PREFIX}/action-proposals/:id:reject`,'proposals.reject',{auth:true},async ({user,params})=>{const proposal=state.proposals.get(params.id);if(!proposal||proposal.owner_id!==user.id)throw apiError(404,'RESOURCE_NOT_FOUND','提案不存在');proposal.status='REJECTED';return{data:{proposal_id:proposal.id,status:'REJECTED'}}})

  add('GET',`${API_PREFIX}/reminders/create-options`,'reminders.create-options',{auth:true},async ({user})=>{const tasks=[...state.tasks.values()].filter(task=>task.owner_id===user.id&&task.status!=='CANCELLED').sort((a,b)=>Date.parse(b.updated_at)-Date.parse(a.updated_at)).map(task=>clone(task));return{data:{tasks}}})
  add('GET',`${API_PREFIX}/reminders`,'reminders.list',{auth:true},async ({user,query})=>({data:page([...state.reminders.values()].filter(reminder=>state.tasks.get(reminder.task_id)?.owner_id===user.id&&(!query.task_id||reminder.task_id===query.task_id)&&(!query.status||reminder.status===query.status)),query)}))
  add('POST',`${API_PREFIX}/reminders`,'reminders.create',{auth:true},async ({user,body,req})=>{requireIdempotency(req);required(body,['task_id','lead_minutes','channels']);requireNonEmptyArray(body,'channels');if(!Number.isInteger(body.lead_minutes)||body.lead_minutes<=0)throw apiError(400,'VALIDATION_ERROR','lead_minutes 必须为正整数');const normalizedChannels=body.channels.filter(channel=>channel!=='EMAIL');if(!normalizedChannels.length)throw apiError(400,'VALIDATION_ERROR','channels 至少包含一个有效渠道');const task=userTask(body.task_id,user);const reminderId=id('rem');const reminder={id:reminderId,task_id:task.id,lead_minutes:body.lead_minutes,channels:normalizedChannels,status:'ACTIVE',trigger_at:addMinutes(task.planned_start_at??nowIso(),-body.lead_minutes),version:1,created_at:nowIso()};state.reminders.set(reminderId,reminder);return{status:201,data:reminder}})
  add('PATCH',`${API_PREFIX}/reminders/:id`,'reminders.update',{auth:true},async ({user,params,body,req})=>{ensurePatchBody(body,['lead_minutes','channels']);const reminder=state.reminders.get(params.id);const task=reminder?state.tasks.get(reminder.task_id):null;if(!reminder||!task||task.owner_id!==user.id)throw apiError(404,'RESOURCE_NOT_FOUND','提醒不存在');checkVersion(reminder,req.headers['if-match']);if(body.lead_minutes!==undefined){if(!Number.isInteger(body.lead_minutes)||body.lead_minutes<=0)throw apiError(400,'VALIDATION_ERROR','lead_minutes 必须为正整数');reminder.lead_minutes=body.lead_minutes;reminder.trigger_at=addMinutes(task.planned_start_at??nowIso(),-body.lead_minutes)}if(body.channels!==undefined){requireNonEmptyArray(body,'channels');reminder.channels=body.channels.filter(channel=>channel!=='EMAIL')}reminder.version+=1;return{data:reminder}})
  add('DELETE',`${API_PREFIX}/reminders/:id`,'reminders.delete',{auth:true},async ({params})=>{const reminder=state.reminders.get(params.id);if(reminder)reminder.status='CANCELLED';return{status:204}})
  add('GET',`${API_PREFIX}/notifications`,'notifications.list',{auth:true},async({query})=>{let items=[...state.notifications.values()];if(query.type)items=items.filter(x=>x.type===query.type);if(query.unread!==undefined)items=items.filter(x=>(x.read_at===null)===(query.unread==='true'));return{data:page(items,query)}})
  add('POST',`${API_PREFIX}/notifications/:id:read`,'notifications.read',{auth:true},async({params})=>{const notification=state.notifications.get(params.id);if(notification)notification.read_at=nowIso();return{status:204}})
  add('GET',`${API_PREFIX}/notification-deliveries`,'deliveries.list',{auth:true},async({query})=>{let items=state.deliveries;if(query.reminder_id)items=items.filter(x=>x.reminder_id===query.reminder_id);if(query.status)items=items.filter(x=>x.status===query.status);if(query.channel)items=items.filter(x=>x.channel===query.channel);return{data:page(items,query)}})
  add('GET',`${API_PREFIX}/user/available-channels`,'channels.available',{auth:true},async()=>({data:{channels:[{channel:'IN_APP',available:true,reason:null},{channel:'WECHAT_OFFICIAL_ACCOUNT',available:false,reason:'未绑定微信'}]}}))

  add('POST',`${API_PREFIX}/reports:generate`,'reports.generate',{auth:true},async({body,req})=>{requireIdempotency(req);required(body,['period','start_date','end_date']);if(!['WEEKLY','MONTHLY'].includes(body.period))throw apiError(400,'VALIDATION_ERROR','period 仅支持 WEEKLY/MONTHLY');const reportId=id('rpt');state.reports.set(reportId,{id:reportId,period:body.period,start_date:body.start_date,end_date:body.end_date,status:'READY',metrics:{completed_count:8,overdue_count:1,completion_rate:0.8,avg_actual_minutes:95},summary_text:'自动生成的测试复盘：整体完成情况良好。',created_at:nowIso()});return{status:202,data:{report_id:reportId,status:'PENDING'}}})
  add('GET',`${API_PREFIX}/reports`,'reports.list',{auth:true},async({query})=>{const items=[...state.reports.values()].filter(report=>!query.period||report.period===query.period).map(report=>{const value=clone(report);delete value.summary_text;return value});return{data:page(items,query)}})
  add('GET',`${API_PREFIX}/reports/:id`,'reports.get',{auth:true},async({params})=>{const report=state.reports.get(params.id);if(!report)throw apiError(404,'RESOURCE_NOT_FOUND','报告不存在');return{data:report}})
  add('GET',`${API_PREFIX}/user/profile`,'user.profile.get',{auth:true},async({user})=>({data:{id:user.id,display_name:user.display_name,avatar_url:null,phone_masked:'138****1234',email_masked:'a***@example.com',timezone:user.timezone}}))
  add('PATCH',`${API_PREFIX}/user/profile`,'user.profile.update',{auth:true},async({user,body})=>{if(body?.display_name!==undefined)user.display_name=body.display_name;if(body?.timezone!==undefined)user.timezone=body.timezone;return{data:{id:user.id,display_name:user.display_name,avatar_url:body?.avatar_url??null,phone_masked:'138****1234',email_masked:'a***@example.com',timezone:user.timezone}}})
  add('GET',`${API_PREFIX}/user/preferences`,'user.preferences.get',{auth:true},async({user})=>({data:state.preferences.get(user.id)??{work_days:[1,2,3,4,5],work_start_time:'09:00',work_end_time:'18:00',default_lead_minutes:15,preferred_channels:['IN_APP']}}))
  add('PUT',`${API_PREFIX}/user/preferences`,'user.preferences.update',{auth:true},async({user,body})=>{state.preferences.set(user.id,body);return{data:body}})

  add('GET',`${API_PREFIX}/admin/admins`,'admin.admins.list',{auth:true,root:true},async({query})=>({data:page([...state.users.values()].filter(user=>['ADMIN','SUPER_ADMIN'].includes(user.role)).map(adminUser),query)}))
  add('POST',`${API_PREFIX}/admin/admins`,'admin.admins.promote',{auth:true,root:true},async({body,req})=>{requireIdempotency(req);required(body,['user_id','org_ids']);const target=state.users.get(body?.user_id);if(!target||target.role!=='USER')throw apiError(400,'VALIDATION_ERROR','目标必须是普通用户');target.role='ADMIN';target.org_ids=body.org_ids??[];return{status:201,data:adminUser(target)}})
  add('PATCH',`${API_PREFIX}/admin/admins/:id/scopes`,'admin.admins.scopes',{auth:true,root:true},async({params,body})=>{required(body,['org_ids']);const target=state.users.get(params.id);if(!target||target.role!=='ADMIN')throw apiError(404,'RESOURCE_NOT_FOUND','管理员不存在');target.org_ids=body.org_ids??[];return{data:adminUser(target)}})
  add('DELETE',`${API_PREFIX}/admin/admins/:id`,'admin.admins.demote',{auth:true,root:true},async({params})=>{const target=state.users.get(params.id);if(!target||target.role!=='ADMIN')throw apiError(404,'RESOURCE_NOT_FOUND','管理员不存在');target.role='USER';delete target.org_ids;return{status:204}})
  add('POST',`${API_PREFIX}/admin/super-admin:transfer`,'admin.super.transfer',{auth:true,root:true},async({user,body,req})=>{requireIdempotency(req);required(body,['target_admin_user_id','current_password','reason']);const target=state.users.get(body.target_admin_user_id);if(user.password!==body.current_password)throw apiError(400,'VALIDATION_ERROR','当前密码错误');if(!target||target.role!=='ADMIN')throw apiError(409,'SUPER_ADMIN_SINGLETON_VIOLATION','目标必须是有效管理员');const previous_super_admin_id=user.id;user.role='ADMIN';target.role='SUPER_ADMIN';return{data:{previous_super_admin_id,new_super_admin_id:target.id,previous_role:'ADMIN',new_role:'SUPER_ADMIN',sessions_revoked:true,reauthentication_required:true}}})
  add('GET',`${API_PREFIX}/admin/roles`,'admin.roles.get',{auth:true,admin:true},async()=>({data:{roles:[{code:'SUPER_ADMIN',permissions:['*']},{code:'ADMIN',permissions:['task:read:org','user:manage']},{code:'USER',permissions:['task:read','task:write']}]}}))
  add('PUT',`${API_PREFIX}/admin/roles/:code/permissions`,'admin.roles.update',{auth:true,root:true},async({params,body})=>({data:{code:params.code,permissions:body.permissions??[]}}))

  add('GET',`${API_PREFIX}/admin/users`,'admin.users.list',{auth:true,admin:true},async({query})=>{let items=[...state.users.values()].map(adminUser);if(query.keyword)items=items.filter(x=>`${x.username} ${x.display_name}`.toLowerCase().includes(query.keyword.toLowerCase()));if(query.org_id)items=items.filter(x=>x.org_id===query.org_id);if(query.status)items=items.filter(x=>x.status===query.status);if(query.role)items=items.filter(x=>x.role===query.role);return{data:page(items,query)}})
  add('POST',`${API_PREFIX}/admin/users`,'admin.users.create',{auth:true,admin:true},async({body})=>{required(body,['username','password','display_name']);const userId=id('usr');const user={id:userId,username:body.username,password:body.password,display_name:body.display_name,role:'USER',org_id:body.org_id??null,status:'ENABLED',timezone:'Asia/Shanghai',permissions:['task:read','task:write'],created_at:nowIso()};state.users.set(userId,user);return{status:201,data:adminUser(user)}})
  add('GET',`${API_PREFIX}/admin/users/:id`,'admin.users.get',{auth:true,admin:true},async({params})=>{const user=state.users.get(params.id);if(!user)throw apiError(404,'RESOURCE_NOT_FOUND','用户不存在');return{data:adminUser(user)}})
  add('PATCH',`${API_PREFIX}/admin/users/:id`,'admin.users.update',{auth:true,admin:true},async({params,body})=>{ensurePatchBody(body,['display_name','org_id']);const target=state.users.get(params.id);if(!target||target.role!=='USER')throw apiError(404,'RESOURCE_NOT_FOUND','普通用户不存在');target.display_name=body.display_name??target.display_name;target.org_id=body.org_id??target.org_id;return{data:adminUser(target)}})
  add('PATCH',`${API_PREFIX}/admin/users/:id/status`,'admin.users.status',{auth:true,admin:true},async({params,body})=>{const target=state.users.get(params.id);if(!target||target.role!=='USER')throw apiError(404,'RESOURCE_NOT_FOUND','普通用户不存在');target.status=body.status;return{data:adminUser(target)}})
  add('GET',`${API_PREFIX}/admin/organizations`,'admin.orgs.list',{auth:true,admin:true},async()=>({data:state.organizations}))
  add('POST',`${API_PREFIX}/admin/organizations`,'admin.orgs.create',{auth:true,admin:true},async({body})=>{const org={id:id('org'),name:body.name,parent_id:body.parent_id??null,path:`org_root/${id('node')}`,created_at:nowIso(),children:[]};state.organizations.push(org);return{status:201,data:org}})
  add('PATCH',`${API_PREFIX}/admin/organizations/:id`,'admin.orgs.update',{auth:true,admin:true},async({params,body})=>{ensurePatchBody(body,['name','parent_id']);const org=findOrg(state.organizations,params.id);if(!org)throw apiError(404,'RESOURCE_NOT_FOUND','组织不存在');org.name=body.name??org.name;org.parent_id=body.parent_id??org.parent_id;return{data:org}})
  add('DELETE',`${API_PREFIX}/admin/organizations/:id`,'admin.orgs.delete',{auth:true,admin:true},async({params})=>{deleteOrg(state.organizations,params.id);return{status:204}})

  add('GET',`${API_PREFIX}/admin/agents`,'admin.agents.list',{auth:true,admin:true},async({query})=>({data:page(state.agents,query)}))
  add('PATCH',`${API_PREFIX}/admin/agents/:id/status`,'admin.agents.status',{auth:true,root:true},async({params,body})=>{required(body,['status']);const agent=state.agents.find(item=>item.id===params.id);if(!agent)throw apiError(404,'RESOURCE_NOT_FOUND','Agent 不存在');agent.status=body.status;return{data:agent}})
  add('GET',`${API_PREFIX}/admin/prompts`,'admin.prompts.list',{auth:true,admin:true},async({query})=>({data:page([...state.prompts.values()].filter(x=>!query.keyword||`${x.name} ${x.description}`.includes(query.keyword)),query)}))
  add('POST',`${API_PREFIX}/admin/prompts`,'admin.prompts.create',{auth:true,root:true},async({body})=>{const promptId=id('prm');const prompt={id:promptId,name:body.name,description:body.description??'',latest_version:0,published_version:null};state.prompts.set(promptId,prompt);return{status:201,data:prompt}})
  add('POST',`${API_PREFIX}/admin/prompts/:id/versions`,'admin.prompt.version.create',{auth:true,root:true},async({params,body})=>{const prompt=state.prompts.get(params.id);if(!prompt)throw apiError(404,'RESOURCE_NOT_FOUND','Prompt 不存在');const version=prompt.latest_version+1;prompt.latest_version=version;const value={version,content:body.content,status:'DRAFT',created_at:nowIso()};state.promptVersions.set(`${params.id}:${version}`,value);return{status:201,data:value}})
  add('GET',`${API_PREFIX}/admin/prompts/:id/versions/:version`,'admin.prompt.version.get',{auth:true,admin:true},async({params})=>{const value=state.promptVersions.get(`${params.id}:${params.version}`);if(!value)throw apiError(404,'RESOURCE_NOT_FOUND','版本不存在');return{data:value}})
  add('POST',`${API_PREFIX}/admin/prompts/:id:test`,'admin.prompt.test',{auth:true,admin:true},async()=>({data:{output:'测试输出：已使用脱敏样例完成任务拆解。'}}))
  add('POST',`${API_PREFIX}/admin/prompts/:id/versions/:version:publish`,'admin.prompt.publish',{auth:true,root:true},async({params})=>{const value=state.promptVersions.get(`${params.id}:${params.version}`);if(!value)throw apiError(404,'RESOURCE_NOT_FOUND','版本不存在');value.status='PUBLISHED';state.prompts.get(params.id).published_version=Number(params.version);return{data:value}})
  add('POST',`${API_PREFIX}/admin/prompts/:id/versions/:version:rollback`,'admin.prompt.rollback',{auth:true,root:true},async({params})=>{const value=state.promptVersions.get(`${params.id}:${params.version}`);if(!value)throw apiError(404,'RESOURCE_NOT_FOUND','版本不存在');value.status='ROLLED_BACK';state.prompts.get(params.id).published_version=Number(params.version);return{data:value}})
  add('GET',`${API_PREFIX}/admin/tools`,'admin.tools.list',{auth:true,admin:true},async({query})=>({data:page(state.tools,query)}))
  add('PATCH',`${API_PREFIX}/admin/tools/:id`,'admin.tools.update',{auth:true,root:true},async({params,body})=>{ensurePatchBody(body,['enabled','timeout_ms','retry_limit']);const tool=state.tools.find(item=>item.id===params.id);if(!tool)throw apiError(404,'RESOURCE_NOT_FOUND','工具不存在');Object.assign(tool,body);return{data:tool}})
  add('GET',`${API_PREFIX}/admin/strategies/current`,'admin.strategy.get',{auth:true,admin:true},async()=>({data:state.strategy}))
  add('PUT',`${API_PREFIX}/admin/strategies/current`,'admin.strategy.update',{auth:true,root:true},async({body})=>{Object.assign(state.strategy,body);state.strategy.version+=1;state.strategy.published_at=nowIso();return{data:state.strategy}})

  add('GET',`${API_PREFIX}/admin/audit-logs`,'admin.audit.list',{auth:true,admin:true},async({query})=>({data:page(state.audits.filter(x=>!query.actor_id||x.actor_id===query.actor_id),query)}))
  add('POST',`${API_PREFIX}/admin/audit-logs:export`,'admin.audit.export',{auth:true,admin:true},async()=>({status:202,data:{export_id:id('exp'),status:'PENDING'}}))
  add('GET',`${API_PREFIX}/admin/agent-runs`,'admin.runs.list',{auth:true,admin:true},async({query})=>({data:page([...state.runs.values()].filter(x=>(!query.status||x.status===query.status)&&(!query.intent||x.intent===query.intent)).map(clone),query)}))
  add('GET',`${API_PREFIX}/admin/agent-runs/:id`,'admin.runs.get',{auth:true,admin:true},async({params})=>{const run=state.runs.get(params.id);if(!run)throw apiError(404,'RESOURCE_NOT_FOUND','Run 不存在');return{data:{...clone(run),events:clone(state.runEvents.get(params.id)??[])}}})
  add('POST',`${API_PREFIX}/admin/agent-runs:export`,'admin.runs.export',{auth:true,admin:true},async()=>({status:202,data:{export_id:id('exp'),status:'PENDING'}}))
  add('GET',`${API_PREFIX}/admin/notification-channels`,'admin.channels.list',{auth:true,admin:true},async({query})=>({data:page([...state.channels.values()],query)}))
  add('PATCH',`${API_PREFIX}/admin/notification-channels/:code`,'admin.channels.update',{auth:true,root:true},async({params,body})=>{const channel=state.channels.get(params.code)??{code:params.code,enabled:false,app_id:null,app_secret_masked:null};if(body.enabled!==undefined)channel.enabled=body.enabled;if(body.app_id!==undefined)channel.app_id=body.app_id;if(body.app_secret)channel.app_secret_masked=`****${String(body.app_secret).slice(-4)}`;state.channels.set(params.code,channel);return{data:channel}})
  add('POST',`${API_PREFIX}/admin/notification-channels/:code:test`,'admin.channels.test',{auth:true,root:true},async({body})=>{required(body,['target']);return{data:{delivery_status:'SENT',failure_reason:null}}})
  add('GET',`${API_PREFIX}/admin/message-templates`,'admin.templates.list',{auth:true,admin:true},async({query})=>{let items=[...state.templates.values()];if(query.channel)items=items.filter(x=>x.channel===query.channel);if(query.scene)items=items.filter(x=>x.scene===query.scene);if(query.status)items=items.filter(x=>x.status===query.status);return{data:page(items,query)}})
  add('POST',`${API_PREFIX}/admin/message-templates`,'admin.templates.create',{auth:true,admin:true},async({body})=>{const templateId=id('tpl');const template={id:templateId,...body,status:'ENABLED'};state.templates.set(templateId,template);return{status:201,data:template}})
  add('PATCH',`${API_PREFIX}/admin/message-templates/:id`,'admin.templates.update',{auth:true,admin:true},async({params,body})=>{ensurePatchBody(body,['channel','scene','subject','body','status']);const template=state.templates.get(params.id);if(!template)throw apiError(404,'RESOURCE_NOT_FOUND','模板不存在');Object.assign(template,body);return{data:template}})
  add('GET',`${API_PREFIX}/admin/metrics/summary`,'admin.metrics.summary',{auth:true,admin:true},async()=>({data:{period:'WEEKLY',sample_size:128,task_completion_rate:0.82,avg_plan_accept_rate:0.91,avg_first_byte_ms:1200}}))
  add('GET',`${API_PREFIX}/admin/metrics/trends`,'admin.metrics.trends',{auth:true,admin:true},async({query})=>{const base=query.metric==='avg_first_byte_ms'?1200:0.75;return{data:{points:Array.from({length:7},(_,index)=>({date:dateOnly(index-6),value:base<1?Number((base+index*0.02).toFixed(3)):base+index*15}))}}})
  add('GET',`${API_PREFIX}/admin/metrics/interventions`,'admin.metrics.interventions',{auth:true,admin:true},async({query})=>({data:page(state.interventions.filter(x=>(!query.run_id||x.run_id===query.run_id)&&(!query.intervention_type||x.intervention_type===query.intervention_type)),query)}))

  return {routes,requireAdmin,requireRoot}
}

export function createMockBackend({port=8080,host='127.0.0.1',quiet=false}={}) {
  const state=createSeedState(); const routeHits=new Set(); const {routes,requireAdmin,requireRoot}=createRouter(state,routeHits)
  const server=http.createServer(async(req,res)=>{
    const origin=`http://${req.headers.host??`${host}:${port}`}`
    res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Headers','Authorization,Content-Type,X-Request-Id,Idempotency-Key,If-Match,Last-Event-ID');res.setHeader('Access-Control-Allow-Methods','GET,POST,PATCH,PUT,DELETE,OPTIONS')
    if(req.method==='OPTIONS'){res.writeHead(204);res.end();return}
    const url=new URL(req.url,origin)
    if(url.pathname==='/health'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({status:'ok',service:'flowpilot-node-mock-backend'}));return}
    if(url.pathname==='/mock-qrcode.svg'){const svg='<svg xmlns="http://www.w3.org/2000/svg" width="210" height="210"><rect width="210" height="210" fill="white"/><rect x="20" y="20" width="60" height="60" fill="black"/><rect x="130" y="20" width="60" height="60" fill="black"/><rect x="20" y="130" width="60" height="60" fill="black"/><text x="105" y="112" text-anchor="middle" font-size="14">TEST QR</text></svg>';res.writeHead(200,{'Content-Type':'image/svg+xml'});res.end(svg);return}
    const route=routes.filter(item=>item.method===req.method&&item.regex.test(url.pathname)).sort((a,b)=>b.score-a.score)[0]
    if(!route){sendError(res,apiError(404,'RESOURCE_NOT_FOUND',`未实现接口：${req.method} ${url.pathname}`));return}
    routeHits.add(route.routeId)
    const match=url.pathname.match(route.regex);const params={};route.keys.forEach((key,index)=>params[key]=decodeURIComponent(match[index+1]));const query=Object.fromEntries(url.searchParams.entries())
    try{
      const body=['POST','PATCH','PUT','DELETE'].includes(req.method)?await readBody(req):null
      let user=null
      if(route.options.auth){const authorization=req.headers.authorization;if(!authorization?.startsWith('Bearer '))throw apiError(401,'AUTH_REQUIRED','未登录或令牌失效');const userId=state.accessTokens.get(authorization.slice(7));user=state.users.get(userId);if(!user)throw apiError(401,'AUTH_REQUIRED','未登录或令牌失效')}
      if(route.options.admin)requireAdmin(user);if(route.options.root)requireRoot(user)
      const result=await route.handler({req,res,url,origin,body,params,query,user,state})
      if(result?.handled)return
      sendSuccess(res,result?.data,result?.status??200)
    }catch(error){sendError(res,error)}
  })
  return {
    state,routeHits,
    async start(){await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,resolve)});const address=server.address();const actualPort=typeof address==='object'&&address?address.port:port;if(!quiet)console.log(`FlowPilot Node mock backend: http://${host}:${actualPort}`);return{host,port:actualPort,baseUrl:`http://${host}:${actualPort}`}},
    async stop(){if(!server.listening)return;await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))},
    server,
  }
}

function sendSuccess(res,data,status){if(status===204){res.writeHead(204);res.end();return}const payload={code:'OK',message:'success',data:data??null,trace_id:id('trace')};res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(payload))}
function sendError(res,error){const status=error.status??500;const payload={code:error.code??'INTERNAL_ERROR',message:error.message??'未分类服务错误',details:error.details??[],trace_id:id('trace')};if(!res.headersSent)res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(payload))}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if(isDirectRun){const port=Number(process.env.MOCK_PORT??8080);const host=process.env.MOCK_HOST??'127.0.0.1';const app=createMockBackend({port,host});await app.start();const shutdown=async()=>{await app.stop();process.exit(0)};process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown)}
