<template>
  <div class="page page-wide my-day-page">
    <section class="my-day-hero">
      <div class="my-day-hero__copy">
        <div class="hero-eyebrow"><span>✦</span> AI 已根据优先级与截止时间整理</div>
        <h1>我的一天</h1>
        <div class="hero-actions">
          <el-button type="primary" @click="$router.push('/goal')">告诉 AI 新目标</el-button>
          <el-button @click="openCreate">＋ 添加任务</el-button>
        </div>
        <div class="hero-metrics">
          <div><strong>{{ overview.pending }}</strong><span>待开始</span></div>
          <div><strong>{{ overview.in_progress }}</strong><span>进行中</span></div>
          <div><strong>{{ overview.done }}</strong><span>已完成</span></div>
          <div :class="{ 'is-risk': overview.overdue > 0 }"><strong>{{ overview.overdue }}</strong><span>已逾期</span></div>
        </div>
      </div>
      <div class="hero-visual" aria-hidden="true">
        <div class="hero-sun"><span></span></div>
        <div class="hero-hill hero-hill--back"></div>
        <div class="hero-hill hero-hill--front"></div>
        <div class="hero-grid"></div>
      </div>
    </section>

    <div class="day-overview-grid">
      <section class="priority-panel">
        <div class="section-heading">
          <div><span class="section-heading__icon">✦</span><div><h2>AI 今日优先级</h2><p>基于当前任务数据生成，仅改变展示顺序。</p></div></div>
          <el-tag type="primary">{{ priorityTasks.length }} 项</el-tag>
        </div>
        <div v-if="priorityTasks.length" class="priority-list">
          <button v-for="(task,index) in priorityTasks" :key="task.id" class="priority-row" type="button" @click="$router.push(`/tasks/${task.id}`)">
            <span class="priority-check" :class="{ 'is-done': task.status === 'DONE' }">{{ task.status === 'DONE' ? '✓' : '' }}</span>
            <span class="priority-index">{{ String(index + 1).padStart(2,'0') }}</span>
            <span class="priority-row__main"><strong>{{ task.title }}</strong><small>{{ taskTimeLabel(task) }}</small></span>
            <el-tag size="small" :type="priorityTagType(task.priority)">{{ priorityLabel(task.priority) }}</el-tag>
            <span v-if="task.overdue" class="priority-flag">⚑</span>
          </button>
        </div>
        <el-empty v-else description="暂时没有可优先安排的任务" :image-size="72" />
      </section>

      <section class="focus-card">
        <div class="focus-card__head"><span>今日专注</span><strong>{{ focusPercent }}%</strong></div>
        <div class="focus-ring" :style="{ '--progress': `${focusPercent * 3.6}deg` }"><div><strong>{{ overview.done }}</strong><span>/ {{ overview.total }}</span></div></div>
        <p>已完成 {{ overview.done }} 项任务。保持节奏，FlowPilot 会继续帮你识别风险。</p>
        <div class="focus-legend"><span><i class="is-done"></i>已完成</span><span><i></i>待处理</span></div>
      </section>
    </div>

    <section class="workspace-panel">
      <div class="workspace-panel__top">
        <div class="workspace-title">
          <div class="workspace-title__icon">▦</div>
          <div><h2>任务与日程</h2><p>日历、列表使用同一份后端数据。</p></div>
        </div>
        <div class="workspace-switch">
          <button type="button" :class="{ 'is-active': workspaceView === 'calendar' }" @click="workspaceView='calendar'">日历</button>
          <button type="button" :class="{ 'is-active': workspaceView === 'list' }" @click="workspaceView='list'">列表</button>
        </div>
      </div>

      <template v-if="workspaceView==='calendar'">
        <div class="calendar-toolbar">
          <div class="calendar-period">
            <el-button circle aria-label="上一时间段" @click="move(-1)">‹</el-button>
            <div><strong>{{ rangeTitle }}</strong><span>{{ viewLabel }}视图</span></div>
            <el-button circle aria-label="下一时间段" @click="move(1)">›</el-button>
          </div>
          <div class="calendar-actions">
            <el-button @click="today">今天</el-button>
            <el-date-picker v-model="date" type="date" value-format="YYYY-MM-DD" aria-label="选择日期" @change="loadCalendar" />
            <el-radio-group v-model="view" @change="loadCalendar">
              <el-radio-button value="DAY">日</el-radio-button>
              <el-radio-button value="WEEK">周</el-radio-button>
              <el-radio-button value="MONTH">月</el-radio-button>
            </el-radio-group>
          </div>
        </div>
        <CalendarBoard :calendar="calendar" :view="view" @open-task="$router.push(`/tasks/${$event}`)" />
      </template>

      <template v-else>
        <div class="list-filter-bar">
          <el-select v-model="filters.status" clearable placeholder="状态"><el-option value="PENDING" label="待开始"/><el-option value="IN_PROGRESS" label="进行中"/><el-option value="DONE" label="已完成"/></el-select>
          <el-select v-model="filters.priority" clearable placeholder="优先级"><el-option value="HIGH" label="高"/><el-option value="MEDIUM" label="中"/><el-option value="LOW" label="低"/></el-select>
          <el-checkbox v-model="filters.overdue">仅逾期</el-checkbox>
          <el-input v-model="filters.keyword" clearable placeholder="搜索任务关键词" />
          <el-button type="primary" plain @click="loadTasks">筛选</el-button>
        </div>
        <div class="task-list-shell">
          <div class="task-list-head"><span>任务</span><span>状态</span><span>计划时间</span><span>进度</span><span></span></div>
          <article v-for="task in tasks" :key="task.id" class="task-list-row" @dblclick="openEdit(task)">
            <div class="task-cell task-cell--title">
              <button class="task-round-check" type="button" :class="{ 'is-done':task.status==='DONE' }" @click.stop="$router.push(`/tasks/${task.id}`)">{{ task.status==='DONE'?'✓':'' }}</button>
              <div><strong>{{ task.title }}</strong><small>{{ priorityLabel(task.priority) }}优先级<span v-if="task.overdue"> · 已逾期</span></small></div>
            </div>
            <div><el-tag :type="statusTagType(task.status)">{{ statusLabel(task.status) }}</el-tag></div>
            <div class="task-time-cell"><strong>{{ fmtDateTime(task.planned_start_at) }}</strong><small>至 {{ fmtDateTime(task.planned_end_at) }}</small></div>
            <div><el-progress :percentage="task.progress" /></div>
            <div class="row-actions"><el-button link @click.stop="openEdit(task)">编辑</el-button><el-button link type="danger" :disabled="task.status==='CANCELLED'" @click.stop="cancelTask(task)">取消</el-button></div>
          </article>
          <el-empty v-if="!tasks.length" description="没有符合条件的任务" />
        </div>
      </template>
    </section>

    <el-dialog v-model="visible" :title="editing?.id ? '编辑任务' : '手工创建任务'" width="600px" :close-on-click-modal="false">
      <el-form v-if="editing" label-width="100px">
        <el-form-item label="标题"><el-input v-model="editing.title" /></el-form-item>
        <el-form-item label="描述"><el-input v-model="editing.description" type="textarea" /></el-form-item>
        <el-form-item label="优先级"><el-select v-model="editing.priority" style="width:100%"><el-option value="HIGH" label="高"/><el-option value="MEDIUM" label="中"/><el-option value="LOW" label="低"/></el-select></el-form-item>
        <el-form-item label="开始"><el-date-picker v-model="editing.planned_start_at" type="datetime" value-format="YYYY-MM-DDTHH:mm:ssZ" style="width:100%" /></el-form-item>
        <el-form-item label="结束"><el-date-picker v-model="editing.planned_end_at" type="datetime" value-format="YYYY-MM-DDTHH:mm:ssZ" style="width:100%" /></el-form-item>
        <el-form-item label="截止"><el-date-picker v-model="editing.deadline_at" type="datetime" value-format="YYYY-MM-DDTHH:mm:ssZ" style="width:100%" /></el-form-item>
        <el-form-item label="预计分钟"><el-input-number v-model="editing.estimated_minutes" :min="5" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="visible=false">取消</el-button><el-button type="primary" :loading="saving" @click="save">保存任务</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, toRaw } from 'vue'
import dayjs from 'dayjs'
import { ElMessage, ElMessageBox } from 'element-plus'
import CalendarBoard from '@/components/user/CalendarBoard.vue'
import { dashboardApi, tasksApi } from '@/api/tasks'
import type { CalendarData, CalendarView, DashboardOverview, Priority, Task, TaskStatus } from '@/types'
import { fmtDateTime, priorityTagType, priorityText, statusName, statusTagType } from '@/utils/format'

const overview = ref<DashboardOverview>({ total:0, pending:0, in_progress:0, done:0, overdue:0 })
const calendar = ref<CalendarData>({ view:'WEEK', range_start:'', range_end:'', days:[] })
const tasks = ref<Task[]>([])
const view = ref<CalendarView>('WEEK')
const workspaceView = ref<'calendar'|'list'>('calendar')
const date = ref(dayjs().format('YYYY-MM-DD'))
const filters = ref<{status?:TaskStatus;priority?:Priority;overdue:boolean;keyword:string}>({ overdue:false, keyword:'' })
const visible = ref(false)
const saving = ref(false)
const editing = ref<any>(null)

const metrics = computed(() => [
  { label:'总任务', value:overview.value.total },
  { label:'待开始', value:overview.value.pending },
  { label:'进行中', value:overview.value.in_progress },
  { label:'已完成', value:overview.value.done },
  { label:'逾期', value:overview.value.overdue },
])
const todayText = computed(() => dayjs().format('YYYY年M月D日 dddd'))
const focusPercent = computed(() => overview.value.total ? Math.round(overview.value.done / overview.value.total * 100) : 0)
const priorityTasks = computed(() => [...tasks.value]
  .filter(task => task.status !== 'CANCELLED')
  .sort((a,b) => {
    if (Boolean(a.overdue) !== Boolean(b.overdue)) return a.overdue ? -1 : 1
    const order:Record<string,number> = { HIGH:0, MEDIUM:1, LOW:2 }
    const priorityDiff = (order[String(a.priority)] ?? 9) - (order[String(b.priority)] ?? 9)
    if (priorityDiff) return priorityDiff
    return Date.parse(a.deadline_at || a.planned_start_at || '2999-12-31') - Date.parse(b.deadline_at || b.planned_start_at || '2999-12-31')
  }).slice(0,5))
const viewLabel = computed(() => ({ DAY:'日', WEEK:'周', MONTH:'月' } as const)[view.value])
const rangeTitle = computed(() => {
  if (!calendar.value.range_start) return '加载中'
  if (view.value === 'DAY') return dayjs(calendar.value.range_start).format('YYYY年M月D日')
  if (view.value === 'MONTH') return dayjs(calendar.value.range_start).format('YYYY年M月')
  return `${dayjs(calendar.value.range_start).format('M月D日')} - ${dayjs(calendar.value.range_end).format('M月D日')}`
})

async function load() {
  overview.value = await dashboardApi.overview()
  await Promise.all([loadCalendar(), loadTasks()])
}
async function loadCalendar() { calendar.value = await dashboardApi.calendar({ view:view.value, date:date.value }) }
async function loadTasks() {
  tasks.value = (await tasksApi.list({ status:filters.value.status, priority:filters.value.priority, overdue:filters.value.overdue || undefined, keyword:filters.value.keyword || undefined, limit:100 })).items
}
function move(step:number) {
  const unit = view.value === 'DAY' ? 'day' : view.value === 'WEEK' ? 'week' : 'month'
  date.value = dayjs(date.value).add(step, unit).format('YYYY-MM-DD')
  void loadCalendar()
}
function today() { date.value = dayjs().format('YYYY-MM-DD'); void loadCalendar() }
function taskTimeLabel(task:Task) {
  if (task.deadline_at) return `截止 ${dayjs(task.deadline_at).format('M月D日 HH:mm')}`
  if (task.planned_start_at) return dayjs(task.planned_start_at).format('M月D日 HH:mm')
  return '未安排时间'
}
function openCreate() {
  editing.value = { title:'', description:'', priority:'MEDIUM', planned_start_at:dayjs().add(1,'hour').format(), planned_end_at:dayjs().add(2,'hour').format(), deadline_at:dayjs().add(1,'day').format(), estimated_minutes:60 }
  visible.value = true
}
function openEdit(row:Task) {
  if (row.status === 'CANCELLED') return ElMessage.warning('已取消任务不可编辑')
  editing.value = structuredClone(toRaw(row))
  visible.value = true
}
async function save() {
  if (!editing.value?.title?.trim()) return ElMessage.warning('请输入标题')
  if (editing.value.planned_start_at && editing.value.planned_end_at && new Date(editing.value.planned_end_at) <= new Date(editing.value.planned_start_at)) return ElMessage.error('结束时间必须晚于开始时间')
  saving.value = true
  try {
    if (editing.value.id) {
      await tasksApi.updateCalendar(editing.value.id, editing.value.version, {
        title:editing.value.title,
        description:editing.value.description || null,
        priority:editing.value.priority,
        planned_start_at:editing.value.planned_start_at || null,
        planned_end_at:editing.value.planned_end_at || null,
        deadline_at:editing.value.deadline_at || null,
        estimated_minutes:editing.value.estimated_minutes ?? null,
      })
    } else {
      await tasksApi.create({
        title:editing.value.title,
        description:editing.value.description || null,
        priority:editing.value.priority,
        planned_start_at:editing.value.planned_start_at || null,
        planned_end_at:editing.value.planned_end_at || null,
        deadline_at:editing.value.deadline_at || null,
        estimated_minutes:editing.value.estimated_minutes ?? null,
      })
    }
    visible.value = false
    await load()
    ElMessage.success('任务已保存')
  } finally {
    saving.value = false
  }
}
async function cancelTask(task:Task) {
  await ElMessageBox.confirm(`确认取消任务“${task.title}”？取消后任务状态将变为已取消。`, '取消任务', { type:'warning', confirmButtonText:'确认取消' })
  await tasksApi.remove(task.id, task.version)
  await load()
  ElMessage.success('任务已取消')
}
function statusLabel(value:TaskStatus) { return statusName[value] }
function priorityLabel(value:Priority | string) { return priorityText(value) }

onMounted(load)
</script>

<style scoped>
.my-day-page{padding-top:22px}.my-day-hero{position:relative;min-height:250px;margin-bottom:18px;overflow:hidden;border-radius:20px;background:linear-gradient(112deg,#4d5fd8 0%,#5f6deb 38%,#49a6e9 100%);box-shadow:0 18px 45px rgba(70,88,194,.18);color:#fff}.my-day-hero__copy{position:relative;z-index:3;width:min(650px,65%);padding:32px 34px}.hero-eyebrow{display:flex;align-items:center;gap:7px;margin-bottom:12px;color:#e4e8ff;font-size:11px;font-weight:650}.hero-eyebrow span{display:grid;place-items:center;width:23px;height:23px;border-radius:8px;background:rgba(255,255,255,.16)}.my-day-hero h1{margin:0;font-size:39px;line-height:1.1;font-weight:790;letter-spacing:-.05em}.my-day-hero p{margin:9px 0 20px;color:#e4e9ff}.hero-actions{display:flex;gap:9px;flex-wrap:wrap}.hero-actions :deep(.el-button--primary){--el-button-bg-color:#fff;--el-button-border-color:#fff;--el-button-text-color:#4f58c8;--el-button-hover-bg-color:#f5f6ff;--el-button-hover-border-color:#f5f6ff}.hero-actions :deep(.el-button:not(.el-button--primary)){border-color:rgba(255,255,255,.25);background:rgba(255,255,255,.12);color:#fff}.hero-metrics{display:flex;gap:0;margin-top:23px}.hero-metrics>div{min-width:92px;padding-right:20px;margin-right:20px;border-right:1px solid rgba(255,255,255,.18)}.hero-metrics>div:last-child{border-right:0}.hero-metrics strong,.hero-metrics span{display:block}.hero-metrics strong{font-size:22px}.hero-metrics span{color:#dce2ff;font-size:10px}.hero-metrics .is-risk strong{color:#ffe3bd}.hero-visual{position:absolute;inset:0 0 0 55%;overflow:hidden}.hero-grid{position:absolute;inset:0;opacity:.14;background-image:linear-gradient(rgba(255,255,255,.4) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.35) 1px,transparent 1px);background-size:42px 42px;transform:perspective(500px) rotateX(60deg) scale(1.4);transform-origin:bottom}.hero-sun{position:absolute;right:13%;top:20px;width:132px;height:132px;border-radius:50%;background:radial-gradient(circle,#fff8c8 0%,#ffd99a 36%,rgba(255,192,112,.25) 70%,transparent 72%);filter:blur(.2px)}.hero-sun span{position:absolute;inset:-28px;border-radius:50%;border:1px solid rgba(255,255,255,.18)}.hero-hill{position:absolute;left:-15%;right:-12%;bottom:-120px;height:230px;border-radius:50% 50% 0 0}.hero-hill--back{bottom:-92px;background:linear-gradient(145deg,rgba(123,92,218,.68),rgba(81,93,213,.35));transform:rotate(-7deg)}.hero-hill--front{background:linear-gradient(145deg,#354bc9,#263cae);transform:rotate(5deg)}
.day-overview-grid{display:grid;grid-template-columns:minmax(0,1fr) 286px;gap:16px;margin-bottom:17px}.priority-panel,.focus-card,.workspace-panel{border:1px solid #e4e7ed;border-radius:16px;background:#fff;box-shadow:0 5px 18px rgba(34,43,70,.045)}.priority-panel{padding:18px}.section-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:12px}.section-heading>div{display:flex;gap:10px}.section-heading__icon{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:#efedff;color:#625add}.section-heading h2,.workspace-title h2{margin:0;color:#262d3d;font-size:16px}.section-heading p,.workspace-title p{margin:3px 0 0;color:#969dac;font-size:10px}.priority-list{display:flex;flex-direction:column}.priority-row{display:grid;grid-template-columns:24px 25px minmax(0,1fr) auto 18px;align-items:center;gap:9px;width:100%;min-height:51px;padding:5px 7px;border:0;border-top:1px solid #f0f1f4;background:transparent;text-align:left;cursor:pointer}.priority-row:first-child{border-top:0}.priority-row:hover{border-radius:9px;background:#f7f7fb}.priority-check,.task-round-check{display:grid;place-items:center;border:1.5px solid #b8bec9;border-radius:50%;background:#fff;color:#fff}.priority-check{width:20px;height:20px;font-size:10px}.priority-check.is-done,.task-round-check.is-done{border-color:#55bd91;background:#55bd91}.priority-index{color:#b1b6c0;font-family:var(--fp-font-mono);font-size:9px}.priority-row__main{min-width:0}.priority-row__main strong,.priority-row__main small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.priority-row__main strong{color:#343b4b;font-size:12px}.priority-row__main small{margin-top:2px;color:#9ca2af;font-size:9px}.priority-flag{color:#e65762}.focus-card{display:flex;align-items:center;flex-direction:column;padding:19px}.focus-card__head{display:flex;justify-content:space-between;width:100%;color:#7d8493;font-size:11px}.focus-card__head strong{color:#4e55c8}.focus-ring{display:grid;place-items:center;width:128px;height:128px;margin:17px 0;border-radius:50%;background:conic-gradient(#625de0 var(--progress),#eceef4 0);position:relative}.focus-ring::after{content:"";position:absolute;inset:12px;border-radius:50%;background:#fff}.focus-ring>div{position:relative;z-index:1}.focus-ring strong{font-size:28px;color:#2b3140}.focus-ring span{color:#9ba1ad}.focus-card p{margin:0;color:#7e8594;font-size:10px;line-height:1.65;text-align:center}.focus-legend{display:flex;gap:16px;margin-top:14px;color:#8e95a2;font-size:9px}.focus-legend span{display:flex;align-items:center;gap:5px}.focus-legend i{width:7px;height:7px;border-radius:50%;background:#d9dde6}.focus-legend i.is-done{background:#625de0}
.workspace-panel{overflow:hidden}.workspace-panel__top{display:flex;align-items:center;justify-content:space-between;gap:15px;padding:16px 18px;border-bottom:1px solid #eceef2}.workspace-title{display:flex;align-items:center;gap:10px}.workspace-title__icon{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:#edf6ff;color:#4785c5}.workspace-switch{display:flex;padding:3px;border-radius:9px;background:#f0f1f5}.workspace-switch button{min-width:62px;height:29px;border:0;border-radius:7px;background:transparent;color:#818897;font-size:10px;cursor:pointer}.workspace-switch button.is-active{background:#fff;color:#5055c8;box-shadow:0 2px 8px rgba(36,44,68,.08);font-weight:700}.calendar-toolbar{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:14px 17px;border-bottom:1px solid #eceef2;background:#fbfbfc}.calendar-period,.calendar-actions{display:flex;align-items:center;gap:9px}.calendar-period>div{min-width:150px;text-align:center}.calendar-period strong,.calendar-period span{display:block}.calendar-period strong{color:#333a49;font-size:14px}.calendar-period span{color:#a1a7b3;font-size:9px}.calendar-actions{flex-wrap:wrap;justify-content:flex-end}.workspace-panel :deep(.calendar-board){border:0;border-radius:0}.list-filter-bar{display:grid;grid-template-columns:150px 150px auto minmax(180px,1fr) auto;gap:9px;padding:13px 16px;border-bottom:1px solid #eceef2;background:#fbfbfc}.task-list-shell{padding:0 17px 14px}.task-list-head,.task-list-row{display:grid;grid-template-columns:minmax(260px,1.4fr) 110px minmax(210px,1fr) 170px 120px;gap:15px;align-items:center}.task-list-head{height:39px;color:#9ba1ae;font-size:9px;font-weight:700;text-transform:uppercase}.task-list-row{min-height:61px;border-top:1px solid #eef0f3}.task-list-row:hover{background:#fafafe}.task-cell--title{display:flex;align-items:center;gap:10px;min-width:0}.task-round-check{width:22px;height:22px;flex:0 0 auto;cursor:pointer}.task-cell--title>div{min-width:0}.task-cell--title strong,.task-cell--title small,.task-time-cell strong,.task-time-cell small{display:block}.task-cell--title strong{overflow:hidden;color:#353c4c;font-size:12px;text-overflow:ellipsis;white-space:nowrap}.task-cell--title small,.task-time-cell small{margin-top:2px;color:#9ba2af;font-size:9px}.task-cell--title small span{color:#d95159}.task-time-cell strong{color:#626a7a;font-size:10px}.row-actions{display:flex}.row-actions :deep(.el-button){font-size:10px}
@media(max-width:1100px){.day-overview-grid{grid-template-columns:1fr}.focus-card{display:grid;grid-template-columns:1fr 128px 1.5fr;gap:18px}.focus-ring{margin:0}.focus-card__head{align-self:start;flex-direction:column;justify-content:center}.focus-card p{text-align:left}.focus-legend{grid-column:3;margin:0}.task-list-head,.task-list-row{grid-template-columns:minmax(240px,1fr) 100px minmax(200px,1fr) 150px}.task-list-head>span:last-child,.task-list-row>.row-actions{display:none}}
@media(max-width:900px){.my-day-hero__copy{width:75%}.hero-visual{left:65%}.list-filter-bar{grid-template-columns:1fr 1fr}.list-filter-bar .el-input{grid-column:1/-1}.task-list-head{display:none}.task-list-row{grid-template-columns:1fr 110px;gap:8px;padding:12px 0}.task-list-row>.task-time-cell,.task-list-row>div:nth-child(4){grid-column:1/-1}.task-list-row>.row-actions{display:flex}}
@media(max-width:767px){.my-day-page{padding-top:14px}.my-day-hero{min-height:340px;border-radius:16px}.my-day-hero__copy{width:100%;padding:24px 20px}.my-day-hero h1{font-size:33px}.hero-visual{inset:46% 0 0}.hero-sun{right:8%;top:10px;width:100px;height:100px}.hero-metrics{justify-content:space-between}.hero-metrics>div{min-width:0;padding-right:12px;margin-right:12px}.hero-actions{position:relative;z-index:4}.day-overview-grid{gap:12px}.focus-card{display:flex}.focus-legend{margin-top:14px}.workspace-panel__top{align-items:flex-start;flex-direction:column}.workspace-switch{width:100%}.workspace-switch button{flex:1}.calendar-toolbar{align-items:flex-start;flex-direction:column}.calendar-period{width:100%;justify-content:space-between}.calendar-actions{width:100%}.calendar-actions :deep(.el-date-editor),.calendar-actions :deep(.el-radio-group){width:100%}.calendar-actions :deep(.el-radio-button){flex:1}.calendar-actions :deep(.el-radio-button__inner){width:100%}.list-filter-bar{grid-template-columns:1fr}.list-filter-bar .el-input{grid-column:auto}.task-list-row{grid-template-columns:1fr}.task-list-row>div:nth-child(2){justify-self:start}.task-list-row>.task-time-cell,.task-list-row>div:nth-child(4){grid-column:auto}}
</style>
