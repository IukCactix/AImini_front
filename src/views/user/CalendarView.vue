<template>
  <div class="page page-wide">
    <div class="page-header">
      <div>
        <div class="page-eyebrow">U-004 · TIME CENTER</div>
        <h1 class="page-title">日程看板</h1>
        <p class="page-subtitle">按日、周、月查看任务安排。日历仅支持点击查看，不支持拖动改期。</p>
      </div>
      <div class="page-actions"><el-button type="primary" @click="$router.push('/goal')">智能对话</el-button></div>
    </div>

    <div class="card-grid" style="margin-bottom:16px">
      <div v-for="metric in metrics" :key="metric.label" class="metric-card" :class="{'is-danger':metric.label.includes('逾期') && Number(metric.value) > 0}">
        <span class="metric-label">{{ metric.label }}</span><div class="value">{{ metric.value }}</div>
      </div>
    </div>

    <section class="panel calendar-panel">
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
            <el-radio-button value="DAY">日视图</el-radio-button>
            <el-radio-button value="WEEK">周视图</el-radio-button>
            <el-radio-button value="MONTH">月视图</el-radio-button>
          </el-radio-group>
          <el-button @click="openCreate">手工创建</el-button>
        </div>
      </div>
      <CalendarBoard :calendar="calendar" :view="view" @open-task="$router.push(`/tasks/${$event}`)" />
    </section>

    <section class="panel">
      <div class="panel-header"><div><h3>任务清单</h3><p>筛选不会改变任务数据，只按当前条件重新查询。</p></div></div>
      <div class="toolbar filter-bar">
        <el-select v-model="filters.status" clearable placeholder="状态"><el-option value="PENDING" label="待开始"/><el-option value="IN_PROGRESS" label="进行中"/><el-option value="DONE" label="已完成"/></el-select>
        <el-select v-model="filters.priority" clearable placeholder="优先级"><el-option value="HIGH" label="高"/><el-option value="MEDIUM" label="中"/><el-option value="LOW" label="低"/></el-select>
        <el-checkbox v-model="filters.overdue">仅逾期</el-checkbox>
        <el-input v-model="filters.keyword" clearable placeholder="搜索任务关键词" style="width:190px" />
        <el-button type="primary" plain @click="loadTasks">查询任务</el-button>
      </div>
      <div style="overflow-x:auto">
        <el-table :data="tasks" row-key="id" @row-dblclick="openEdit">
          <el-table-column label="任务" min-width="210"><template #default="scope"><span v-if="scope.row.overdue" class="overdue-dot"></span><el-button class="task-title-link" link @click="$router.push(`/tasks/${scope.row.id}`)">{{ scope.row.title }}</el-button></template></el-table-column>
          <el-table-column label="状态" width="105"><template #default="scope"><el-tag :type="statusTagType(scope.row.status)">{{ statusLabel(scope.row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="优先级" width="90"><template #default="scope"><el-tag :type="priorityTagType(scope.row.priority)">{{ priorityLabel(scope.row.priority) }}</el-tag></template></el-table-column>
          <el-table-column label="计划时间" min-width="290"><template #default="scope">{{ fmtDateTime(scope.row.planned_start_at) }} ~ {{ fmtDateTime(scope.row.planned_end_at) }}</template></el-table-column>
          <el-table-column label="进度" width="155"><template #default="scope"><el-progress :percentage="scope.row.progress" /></template></el-table-column>
          <el-table-column label="操作" width="130" fixed="right">
            <template #default="scope">
              <el-button link @click.stop="openEdit(scope.row)">编辑</el-button>
              <el-button link type="danger" :disabled="scope.row.status==='CANCELLED'" @click.stop="cancelTask(scope.row)">取消</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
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
.calendar-panel{padding:0;overflow:hidden}.calendar-toolbar{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:18px;border-bottom:1px solid var(--fp-color-border);background:var(--fp-color-surface)}.calendar-period,.calendar-actions{display:flex;align-items:center;gap:10px}.calendar-period>div{min-width:160px;text-align:center}.calendar-period strong,.calendar-period span{display:block}.calendar-period strong{color:var(--fp-color-text-strong);font-size:17px}.calendar-period span{margin-top:1px;color:var(--fp-color-text-muted);font-size:11px}.calendar-actions{flex-wrap:wrap;justify-content:flex-end}.calendar-panel :deep(.calendar-board){border:0;border-radius:0}.overdue-dot{display:inline-block;width:7px;height:7px;margin-right:6px;border-radius:50%;background:var(--fp-color-danger-600)}
@media(max-width:1024px){.calendar-toolbar{align-items:flex-start;flex-direction:column}.calendar-actions{justify-content:flex-start}}
@media(max-width:767px){.calendar-toolbar{padding:14px}.calendar-period{width:100%;justify-content:space-between}.calendar-actions{width:100%}.calendar-actions :deep(.el-date-editor){width:100%}.calendar-actions :deep(.el-radio-group){width:100%}.calendar-actions :deep(.el-radio-button){flex:1}.calendar-actions :deep(.el-radio-button__inner){width:100%}}
</style>
