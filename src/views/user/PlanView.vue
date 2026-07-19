<template>
  <div class="page page-wide plan-page">
    <div class="plan-page-head">
      <div>
        <div class="page-eyebrow">PLAN REVIEW</div>
        <h1>AI 计划草案</h1>
      </div>
      <div class="plan-page-actions"><el-button @click="load">刷新计划</el-button><el-button :disabled="readonly" @click="save">保存草案</el-button></div>
    </div>

    <el-alert v-if="!planId" type="warning" title="没有计划 ID，请先从智能对话生成计划。" show-icon />

    <template v-else-if="plan">
      <div class="stage-rail compact-stage" aria-label="计划执行阶段">
        <div class="stage-step" :class="{'is-done':plan.status!=='DRAFT'&&plan.status!=='FAILED','is-current':plan.status==='DRAFT'||plan.status==='FAILED'}"><span class="stage-step__node">1</span><span class="stage-step__label">计划草案</span></div>
        <div class="stage-step" :class="{'is-done':['READY','EXECUTING','EXECUTED'].includes(plan.status),'is-current':plan.status==='DRAFT'||plan.status==='FAILED'}"><span class="stage-step__node">2</span><span class="stage-step__label">编辑任务</span></div>
        <div class="stage-step" :class="{'is-done':['EXECUTING','EXECUTED'].includes(plan.status),'is-current':plan.status==='READY'}"><span class="stage-step__node">3</span><span class="stage-step__label">校验确认</span></div>
        <div class="stage-step" :class="{'is-done':plan.status==='EXECUTED','is-current':plan.status==='EXECUTING'}"><span class="stage-step__node">4</span><span class="stage-step__label">执行完成</span></div>
      </div>

      <div v-if="readonly" class="freeze-banner"><span aria-hidden="true">◆</span><div><strong>计划内容已冻结</strong><div>当前状态不允许继续编辑，所有执行结果仍以后端返回为准。</div></div></div>

      <section class="project-shell">
        <aside class="project-list-pane">
          <div class="project-list-head">
            <div class="project-avatar">✦</div>
            <div><span>AI 创建的计划</span><h2>{{ plan.items[0]?.title ? '目标执行计划' : '空计划' }}</h2></div>
            <el-tag :type="plan.status==='READY'?'success':'primary'">{{ plan.status }}</el-tag>
          </div>

          <div class="project-tabs"><button class="is-active" type="button">清单</button><button type="button">时间</button><button type="button">提醒</button></div>

          <div class="task-group-title"><span>关键交付</span><small>{{ plan.items.length }} 项</small></div>
          <div class="project-task-list">
            <button v-for="(item,index) in plan.items" :key="item.client_item_id" type="button" class="project-task-row" :class="{'is-selected':selectedItemId===item.client_item_id}" @click="selectedItemId=item.client_item_id" @dblclick="editItem(item)">
              <span class="project-task-check"></span>
              <span class="project-task-main"><strong>{{ item.title }}</strong><small>{{ fmtDateTime(item.planned_start_at) }} · {{ item.estimated_minutes }} 分钟</small></span>
              <span class="project-task-priority" :class="`is-${String(item.priority).toLowerCase()}`">⚑</span>
              <span class="project-task-number">{{ index+1 }}</span>
            </button>
          </div>
          <div class="project-list-foot"><span>计划版本 v{{ plan.version }}</span><span>{{ plan.summary.task_count }} 个任务</span></div>
        </aside>

        <main class="project-detail-pane">
          <template v-if="selectedItem">
            <div class="detail-toolbar">
              <el-button :disabled="readonly" @click="editItem(selectedItem)">编辑任务</el-button>
              <div class="detail-toolbar__icons"><button type="button">☆</button><button type="button">•••</button></div>
            </div>
            <div class="detail-title-row">
              <span class="large-check"></span>
              <div><div class="detail-kicker">计划任务</div><h2>{{ selectedItem.title }}</h2></div>
            </div>
            <div class="detail-field-list">
              <div class="detail-field"><span>优先级</span><div><el-tag :type="priorityTagType(selectedItem.priority)">{{ priorityText(selectedItem.priority) }}</el-tag></div></div>
              <div class="detail-field"><span>开始时间</span><div class="field-value"><i class="field-icon">▣</i>{{ fmtDateTime(selectedItem.planned_start_at) }}</div></div>
              <div class="detail-field"><span>结束时间</span><div class="field-value"><i class="field-icon">▣</i>{{ fmtDateTime(selectedItem.planned_end_at) }}</div></div>
              <div class="detail-field"><span>预计耗时</span><div class="field-value"><i class="field-icon">◷</i>{{ selectedItem.estimated_minutes }} 分钟</div></div>
              <div class="detail-field"><span>提前提醒</span><div class="field-value"><i class="field-icon">♢</i>{{ reminderLeadText(selectedItem) }}</div></div>
              <div class="detail-field"><span>重复次数</span><div class="field-value"><i class="field-icon">↻</i>{{ reminderRepeatText(selectedItem) }}</div></div>
              <div class="detail-field"><span>通知渠道</span><div class="field-value"><i class="field-icon">◎</i>{{ reminderChannelText(selectedItem) }}</div></div>
            </div>
            <div class="detail-description">
              <span>任务说明</span>
              <p>{{ selectedItem.description || 'AI 暂未生成额外说明，你可以通过“编辑任务”补充名称、时间、优先级和提醒。' }}</p>
            </div>
            <div class="detail-ai-note"><div>✦</div><p><strong>AI 编排说明</strong><span>当前显示只使用后端计划数据，不会自动写入或改变任务。</span></p></div>
          </template>
          <el-empty v-else description="请选择左侧任务" />
        </main>
      </section>

      <div class="plan-summary-strip">
        <div><span>计划状态</span><strong>{{ plan.status }}</strong></div>
        <div><span>内容版本</span><strong>v{{ plan.version }}</strong></div>
        <div><span>任务数量</span><strong>{{ plan.summary.task_count }}</strong></div>
        <div><span>提醒数量</span><strong>{{ plan.summary.reminder_count }}</strong></div>
      </div>

      <div class="sticky-actions plan-sticky-actions">
        <div class="sticky-actions__copy"><strong>确认后将由后端执行计划</strong><small>写入操作不会因 UI 调整而自动触发</small></div>
        <el-button type="danger" plain @click="reject">放弃计划</el-button>
        <el-button :disabled="readonly" @click="save">保存修改</el-button>
        <el-button type="primary" :disabled="readonly" @click="validatePlan">校验计划</el-button>
        <el-button v-if="plan.status==='READY'" type="success" :loading="executing" @click="execute">确认并执行</el-button>
      </div>
    </template>

    <el-skeleton v-else :rows="8" animated />

    <el-dialog v-model="editVisible" title="编辑计划任务" width="620px" :close-on-click-modal="false">
      <el-form v-if="editing" label-width="110px">
        <el-form-item label="任务名称"><el-input v-model="editing.title" /></el-form-item>
        <el-form-item label="优先级"><el-select v-model="editing.priority" style="width:100%"><el-option value="HIGH" label="高"/><el-option value="MEDIUM" label="中"/><el-option value="LOW" label="低"/></el-select></el-form-item>
        <el-form-item label="开始时间"><el-date-picker v-model="editing.planned_start_at" type="datetime" value-format="YYYY-MM-DDTHH:mm:ssZ" style="width:100%" /></el-form-item>
        <el-form-item label="结束时间"><el-date-picker v-model="editing.planned_end_at" type="datetime" value-format="YYYY-MM-DDTHH:mm:ssZ" style="width:100%" /></el-form-item>
        <el-form-item label="预计分钟"><el-input-number v-model="editing.estimated_minutes" :min="5" :step="5" /></el-form-item>
        <el-divider content-position="left">提醒设置</el-divider>
        <el-form-item label="提醒时间"><el-select v-model="editingReminder.lead_minutes" style="width:100%"><el-option :value="5" label="开始前 5 分钟"/><el-option :value="15" label="开始前 15 分钟"/><el-option :value="30" label="开始前 30 分钟"/><el-option :value="60" label="开始前 1 小时"/><el-option :value="1440" label="开始前 1 天"/></el-select></el-form-item>
        <el-form-item label="重复次数"><el-input-number v-model="editingReminder.repeat_count" :min="1" :max="10" /></el-form-item>
        <el-form-item label="提醒方式"><el-checkbox-group v-model="editingReminder.channels"><el-checkbox value="IN_APP">站内信</el-checkbox><el-checkbox value="WECHAT_OFFICIAL_ACCOUNT">微信公众号</el-checkbox></el-checkbox-group></el-form-item>
      </el-form>
      <template #footer><el-button @click="editVisible=false">取消</el-button><el-button type="primary" @click="commitEdit">应用修改</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, toRaw } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { plansApi } from '@/api/plans'
import { useWorkspaceStore } from '@/stores/workspace'
import type { Plan, PlanItem, ReminderChannel } from '@/types'
import { channelName, fmtDateTime, priorityTagType, priorityText } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const ws = useWorkspaceStore()
const plan = ref<Plan | null>(null)
const editVisible = ref(false)
const editing = ref<PlanItem | null>(null)
const selectedItemId = ref('')
const editingReminder = ref<{ lead_minutes:number; repeat_count:number; channels:ReminderChannel[] }>({ lead_minutes:15, repeat_count:1, channels:['IN_APP'] })
const executing = ref(false)

const planId = computed(() => String(route.params.id || ws.activePlanId || ''))
const readonly = computed(() => !plan.value || !['DRAFT', 'FAILED'].includes(plan.value.status))
const selectedItem = computed(() => plan.value?.items.find(item => item.client_item_id === selectedItemId.value) || plan.value?.items[0] || null)

async function load() {
  if (!planId.value) return
  plan.value = await plansApi.get(planId.value)
  if (!selectedItemId.value || !plan.value.items.some(item => item.client_item_id === selectedItemId.value)) selectedItemId.value = plan.value.items[0]?.client_item_id || ''
  ws.activePlanId = planId.value
  ws.plan = plan.value
}
function replaceItems(items:PlanItem[]) {
  if (plan.value) plan.value = { ...plan.value, items, modified_by_user:true }
}
function editItem(item:PlanItem) {
  if (readonly.value) return
  selectedItemId.value = item.client_item_id
  editing.value = structuredClone(toRaw(item))
  const reminder = editing.value.reminders?.[0]
  editingReminder.value = { lead_minutes:reminder?.lead_minutes ?? 15, repeat_count:reminder?.repeat_count ?? 1, channels:[...(reminder?.channels?.filter(channel => channel !== 'EMAIL') || ['IN_APP'])] }
  editVisible.value = true
}
function commitEdit() {
  if (!editing.value || !plan.value) return
  if (!editing.value.title.trim()) return ElMessage.warning('请输入任务名称')
  if (new Date(editing.value.planned_end_at) <= new Date(editing.value.planned_start_at)) return ElMessage.error('结束时间必须晚于开始时间')
  if (!editingReminder.value.channels.length) return ElMessage.warning('至少选择一种提醒方式')
  editing.value.reminders = [{ lead_minutes:editingReminder.value.lead_minutes, repeat_count:editingReminder.value.repeat_count, channels:[...editingReminder.value.channels] }]
  replaceItems(plan.value.items.map(item => item.client_item_id === editing.value!.client_item_id ? editing.value! : item))
  editVisible.value = false
}
function resolutions() { return plan.value!.conflicts.filter(conflict => conflict.resolution).map(conflict => ({ conflict_id:conflict.id, resolution:conflict.resolution!, ignore_reason:conflict.ignore_reason || undefined })) }
async function save() { if (!plan.value) return; plan.value = await plansApi.update(plan.value.id, plan.value.version, { items:plan.value.items, conflict_resolutions:resolutions() }); ElMessage.success('草案已保存到后端') }
async function validatePlan() { if (!plan.value) return; await save(); const result = await plansApi.validate(plan.value.id, plan.value.version); plan.value = { ...plan.value, ...result }; if (plan.value.status === 'READY') ElMessage.success('后端校验通过，可直接确认执行') }
async function execute() { if (!plan.value?.content_hash || executing.value) return; executing.value = true; try { await plansApi.execute(plan.value.id, plan.value.version, plan.value.content_hash); ElMessage.success('计划执行成功'); ws.clearPlan(); router.replace('/calendar') } finally { executing.value = false } }
async function reject() { if (!plan.value) return; await ElMessageBox.confirm('确认放弃该计划草案？', '放弃计划', { type:'warning' }); await plansApi.reject(plan.value.id, '用户主动放弃'); ws.clearPlan(); router.replace('/goal') }
function firstReminder(item:PlanItem) { return item.reminders?.[0] }
function reminderLeadText(item:PlanItem) { const minutes = firstReminder(item)?.lead_minutes; if (!minutes) return '未设置'; if (minutes === 1440) return '开始前 1 天'; if (minutes >= 60 && minutes % 60 === 0) return `开始前 ${minutes / 60} 小时`; return `开始前 ${minutes} 分钟` }
function reminderRepeatText(item:PlanItem) { return `${firstReminder(item)?.repeat_count ?? 1} 次` }
function reminderChannelText(item:PlanItem) { const channels = firstReminder(item)?.channels?.filter(channel => channel !== 'EMAIL') || []; return channels.length ? channels.map(channel => channelName[channel]).join('、') : '未设置' }

onMounted(load)
</script>

<style scoped>
.plan-page{padding-top:25px}.plan-page-head{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;margin-bottom:17px}.plan-page-head h1{margin:0;color:#262d3c;font-size:28px;letter-spacing:-.04em}.plan-page-head p{margin:6px 0 0;color:#8f96a5}.plan-page-actions{display:flex;gap:9px}.compact-stage{margin-bottom:15px;padding:13px 17px}.project-shell{display:grid;grid-template-columns:minmax(360px,42%) minmax(0,1fr);min-height:535px;overflow:hidden;border:1px solid #e2e5eb;border-radius:16px;background:#fff;box-shadow:0 8px 28px rgba(38,47,75,.055)}.project-list-pane{display:flex;min-width:0;flex-direction:column;border-right:1px solid #e8eaf0;background:#fcfcfd}.project-list-head{display:grid;grid-template-columns:42px minmax(0,1fr) auto;gap:11px;align-items:center;padding:19px;border-bottom:1px solid #eceef2}.project-avatar{display:grid;place-items:center;width:42px;height:42px;border-radius:12px;background:linear-gradient(145deg,#f0b74f,#eb8a58);color:#fff;font-size:17px}.project-list-head span{color:#9aa1ae;font-size:9px}.project-list-head h2{margin:2px 0 0;color:#2d3443;font-size:15px}.project-tabs{display:flex;height:43px;padding:0 17px;border-bottom:1px solid #eceef2}.project-tabs button{position:relative;padding:0 14px;border:0;background:transparent;color:#949aa7;font-size:10px}.project-tabs button.is-active{color:#514dcc;font-weight:700}.project-tabs button.is-active::after{content:"";position:absolute;left:10px;right:10px;bottom:0;height:2px;background:#625de0}.task-group-title{display:flex;justify-content:space-between;padding:14px 18px 7px;color:#6e7687;font-size:10px;font-weight:700}.task-group-title small{color:#a3a9b5}.project-task-list{flex:1;overflow:auto;padding:0 9px 12px}.project-task-row{display:grid;grid-template-columns:22px minmax(0,1fr) 18px 20px;gap:9px;align-items:center;width:100%;min-height:59px;padding:7px 9px;border:0;border-radius:9px;background:transparent;text-align:left;cursor:pointer}.project-task-row:hover{background:#f4f5f8}.project-task-row.is-selected{background:#eeedff;box-shadow:inset 3px 0 #625de0}.project-task-check,.large-check{border:1.5px solid #aeb5c1;border-radius:50%;background:#fff}.project-task-check{width:19px;height:19px}.project-task-main{min-width:0}.project-task-main strong,.project-task-main small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.project-task-main strong{color:#39404f;font-size:11px}.project-task-main small{margin-top:3px;color:#a0a6b1;font-size:9px}.project-task-priority{font-size:12px}.project-task-priority.is-high{color:#e3545d}.project-task-priority.is-medium{color:#e5a436}.project-task-priority.is-low{color:#8c94a2}.project-task-number{color:#b0b5bf;font-family:var(--fp-font-mono);font-size:9px}.project-list-foot{display:flex;justify-content:space-between;padding:12px 17px;border-top:1px solid #eceef2;color:#9ca2ad;font-size:9px}.project-detail-pane{min-width:0;padding:19px 24px 25px}.detail-toolbar{display:flex;align-items:center;justify-content:space-between;padding-bottom:15px;border-bottom:1px solid #edf0f3}.detail-toolbar__icons{display:flex;gap:5px}.detail-toolbar__icons button{width:30px;height:30px;border:0;border-radius:8px;background:transparent;color:#89909e;cursor:pointer}.detail-toolbar__icons button:hover{background:#f2f3f6}.detail-title-row{display:grid;grid-template-columns:36px minmax(0,1fr);gap:13px;align-items:flex-start;padding:23px 0}.large-check{width:29px;height:29px;margin-top:4px}.detail-kicker{color:#a0a6b2;font-size:9px;font-weight:700;text-transform:uppercase}.detail-title-row h2{margin:5px 0 0;color:#252c3b;font-size:23px;letter-spacing:-.03em}.detail-field-list{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #eceef2;border-left:1px solid #eceef2}.detail-field{display:grid;grid-template-columns:95px minmax(0,1fr);align-items:center;min-height:55px;padding:8px 13px;border-right:1px solid #eceef2;border-bottom:1px solid #eceef2}.detail-field>span{color:#969daa;font-size:9px}.field-value{display:flex;align-items:center;gap:7px;color:#4f5768;font-size:10px}.field-icon{display:grid;place-items:center;width:22px;height:22px;border-radius:7px;background:#f2f3f7;color:#777f90;font-style:normal}.detail-description{margin-top:19px}.detail-description>span{color:#8f96a4;font-size:9px;font-weight:700;text-transform:uppercase}.detail-description p{margin:8px 0 0;padding:14px;border:1px solid #eceef2;border-radius:10px;background:#fafbfc;color:#697182;font-size:11px;line-height:1.7}.detail-ai-note{display:flex;gap:10px;margin-top:16px;padding:13px;border:1px solid #e5e3fb;border-radius:11px;background:#f7f6ff}.detail-ai-note>div{display:grid;place-items:center;width:29px;height:29px;flex:0 0 auto;border-radius:9px;background:#e8e5ff;color:#5c57d7}.detail-ai-note p{margin:0}.detail-ai-note strong,.detail-ai-note span{display:block}.detail-ai-note strong{color:#4f4c7a;font-size:10px}.detail-ai-note span{margin-top:3px;color:#9694ac;font-size:9px}.plan-summary-strip{display:grid;grid-template-columns:repeat(4,1fr);margin-top:14px;border:1px solid #e4e7ed;border-radius:13px;background:#fff}.plan-summary-strip>div{padding:13px 16px;border-right:1px solid #eceef2}.plan-summary-strip>div:last-child{border-right:0}.plan-summary-strip span,.plan-summary-strip strong{display:block}.plan-summary-strip span{color:#9ba1ad;font-size:9px}.plan-summary-strip strong{margin-top:3px;color:#343b4a;font-size:13px}.plan-sticky-actions{justify-content:flex-end}.sticky-actions__copy{margin-right:auto}.sticky-actions__copy strong,.sticky-actions__copy small{display:block}.sticky-actions__copy strong{color:#4b5364;font-size:11px}.sticky-actions__copy small{margin-top:2px;color:#9ba1ae;font-size:9px}
@media(max-width:1000px){.project-shell{grid-template-columns:1fr}.project-list-pane{max-height:430px;border-right:0;border-bottom:1px solid #e8eaf0}.project-detail-pane{min-height:450px}}
@media(max-width:767px){.plan-page-head{flex-direction:column}.plan-page-actions{width:100%}.plan-page-actions .el-button{flex:1}.compact-stage{overflow:auto;grid-template-columns:repeat(4,minmax(150px,1fr))}.project-shell{border-radius:13px}.project-list-pane{max-height:380px}.project-detail-pane{padding:16px}.detail-field-list{grid-template-columns:1fr}.plan-summary-strip{display:flex;overflow:auto}.plan-summary-strip>div{min-width:125px}.plan-sticky-actions{align-items:stretch;flex-direction:column}.sticky-actions__copy{margin:0 0 5px}.plan-sticky-actions .el-button{width:100%;margin:0}}
</style>
