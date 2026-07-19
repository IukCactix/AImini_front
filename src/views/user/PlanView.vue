<template>
  <div class="page page-wide">
    <div class="page-header">
      <div>
        <div class="page-eyebrow">U-002 / U-003 · PLAN ROUTE</div>
        <h1 class="page-title">计划预览与确认</h1>
        <p class="page-subtitle">核对并编辑计划任务，通过后端校验后直接确认执行。版本、内容哈希和幂等链路保持不变。</p>
      </div>
      <div class="page-actions"><el-button @click="load">刷新计划</el-button></div>
    </div>

    <el-alert v-if="!planId" type="warning" title="没有计划 ID，请先从智能对话生成计划。" show-icon />

    <template v-else-if="plan">
      <div class="stage-rail" aria-label="计划执行阶段">
        <div class="stage-step" :class="{'is-done':plan.status!=='DRAFT'&&plan.status!=='FAILED','is-current':plan.status==='DRAFT'||plan.status==='FAILED'}"><span class="stage-step__node">1</span><span class="stage-step__label">计划草案</span></div>
        <div class="stage-step" :class="{'is-done':['READY','EXECUTING','EXECUTED'].includes(plan.status),'is-current':plan.status==='DRAFT'||plan.status==='FAILED'}"><span class="stage-step__node">2</span><span class="stage-step__label">编辑计划</span></div>
        <div class="stage-step" :class="{'is-done':['EXECUTING','EXECUTED'].includes(plan.status),'is-current':plan.status==='READY'}"><span class="stage-step__node">3</span><span class="stage-step__label">校验与确认</span></div>
        <div class="stage-step" :class="{'is-done':plan.status==='EXECUTED','is-current':plan.status==='EXECUTING'}"><span class="stage-step__node">4</span><span class="stage-step__label">执行结果</span></div>
      </div>

      <div v-if="readonly" class="freeze-banner"><span aria-hidden="true">◆</span><div><strong>计划内容已冻结</strong><div>当前状态不允许继续编辑，所有执行结果仍以后端返回为准。</div></div></div>

      <div class="card-grid plan-metrics" style="margin-bottom:16px">
        <div class="metric-card"><span class="metric-label">计划状态</span><div class="value">{{ plan.status }}</div><div class="metric-note">当前业务阶段</div></div>
        <div class="metric-card"><span class="metric-label">内容版本</span><div class="value">v{{ plan.version }}</div><div class="metric-note">保存时携带当前版本</div></div>
        <div class="metric-card"><span class="metric-label">计划任务</span><div class="value">{{ plan.summary.task_count }}</div><div class="metric-note">草案中的任务数量</div></div>
      </div>

      <section class="panel">
        <div class="panel-header">
          <div><h3>计划任务</h3><p>可编辑任务名称、优先级、计划时间和提醒设置；修改后需保存草案。</p></div>
          <el-button :disabled="readonly" @click="save">保存草案</el-button>
        </div>
        <div class="plan-task-table">
          <el-table :data="plan.items" @row-dblclick="editItem">
            <el-table-column prop="title" label="任务" min-width="210" show-overflow-tooltip />
            <el-table-column label="开始" width="170"><template #default="scope">{{ fmtDateTime(scope.row.planned_start_at) }}</template></el-table-column>
            <el-table-column label="结束" width="170"><template #default="scope">{{ fmtDateTime(scope.row.planned_end_at) }}</template></el-table-column>
            <el-table-column label="优先级" width="90"><template #default="scope"><el-tag :type="priorityTagType(scope.row.priority)">{{ priorityText(scope.row.priority) }}</el-tag></template></el-table-column>
            <el-table-column label="提醒时间" width="115"><template #default="scope">{{ reminderLeadText(scope.row) }}</template></el-table-column>
            <el-table-column label="重复次数" width="100"><template #default="scope">{{ reminderRepeatText(scope.row) }}</template></el-table-column>
            <el-table-column label="提醒方式" min-width="150"><template #default="scope">{{ reminderChannelText(scope.row) }}</template></el-table-column>
            <el-table-column label="操作" width="88" fixed="right"><template #default="scope"><el-button link :disabled="readonly" @click.stop="editItem(scope.row)">编辑</el-button></template></el-table-column>
          </el-table>
        </div>
      </section>

      <div class="sticky-actions">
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
        <el-form-item label="提醒时间">
          <el-select v-model="editingReminder.lead_minutes" style="width:100%">
            <el-option :value="5" label="开始前 5 分钟"/>
            <el-option :value="15" label="开始前 15 分钟"/>
            <el-option :value="30" label="开始前 30 分钟"/>
            <el-option :value="60" label="开始前 1 小时"/>
            <el-option :value="1440" label="开始前 1 天"/>
          </el-select>
        </el-form-item>
        <el-form-item label="重复次数"><el-input-number v-model="editingReminder.repeat_count" :min="1" :max="10" /></el-form-item>
        <el-form-item label="提醒方式">
          <el-checkbox-group v-model="editingReminder.channels">
            <el-checkbox value="IN_APP">站内信</el-checkbox>
            <el-checkbox value="WECHAT_OFFICIAL_ACCOUNT">微信公众号</el-checkbox>
          </el-checkbox-group>
        </el-form-item>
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
.plan-metrics{grid-template-columns:repeat(3,minmax(0,1fr))}.plan-task-table{overflow-x:auto}
@media(max-width:767px){.plan-metrics{display:flex}.plan-task-table{margin-inline:-15px}}
</style>
