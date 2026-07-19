<template>
  <div class="page page-wide">
    <div class="page-header">
      <div><div class="page-eyebrow">U-007 · NOTIFICATION</div><h1 class="page-title">提醒与通知</h1><p class="page-subtitle">管理单次提醒、站内通知与发送历史；渠道可用性以后端返回为准。</p></div>
      <div class="page-actions"><el-button type="primary" :loading="createOptionsLoading" @click="openCreate">新建提醒</el-button></div>
    </div>

    <el-tabs v-model="tab">
      <el-tab-pane label="提醒规则" name="rules">
        <section class="panel">
          <div class="panel-header"><div><h3>提醒规则</h3><p>提前时间和通知渠道会按任务计划触发。</p></div></div>
          <div style="overflow-x:auto"><el-table :data="reminders">
            <el-table-column label="任务" min-width="190"><template #default="scope"><div class="task-reference"><strong>{{ taskTitle(scope.row.task_id) }}</strong></div></template></el-table-column>
            <el-table-column label="提醒提前" width="130"><template #default="scope">{{ reminderLeadLabel(scope.row) }}</template></el-table-column>
            <el-table-column label="渠道" min-width="170"><template #default="scope"><el-tag v-for="channel in visibleReminderChannels(scope.row.channels)" :key="channel" style="margin:2px">{{ channelLabel(channel) }}</el-tag></template></el-table-column>
            <el-table-column label="状态" width="110"><template #default="scope">{{ reminderStatusText(scope.row.status) }}</template></el-table-column>
            <el-table-column label="提醒时间" width="180"><template #default="scope">{{ effectiveTriggerText(scope.row) }}</template></el-table-column>
            <el-table-column label="操作" width="130" fixed="right"><template #default="scope"><el-button link @click.stop="edit(scope.row)">编辑</el-button><el-button link type="danger" @click.stop="remove(scope.row)">取消</el-button></template></el-table-column>
          </el-table></div>
        </section>
      </el-tab-pane>

      <el-tab-pane label="站内通知" name="notifications">
        <section class="panel">
          <div class="panel-header"><div><h3>站内通知</h3><p>未读状态与通知内容均使用后端真实数据。</p></div></div>
          <div style="overflow-x:auto"><el-table :data="notifications">
            <el-table-column prop="title" label="标题" min-width="180"/>
            <el-table-column prop="content" label="内容" min-width="300"/>
            <el-table-column label="时间" width="180"><template #default="scope">{{ fmtDateTime(scope.row.created_at) }}</template></el-table-column>
            <el-table-column label="状态" width="90"><template #default="scope"><el-tag :type="scope.row.read_at?'info':'primary'">{{ scope.row.read_at?'已读':'未读' }}</el-tag></template></el-table-column>
            <el-table-column label="操作" width="110" fixed="right"><template #default="scope"><el-button v-if="!scope.row.read_at" link @click="markRead(scope.row.id)">标记已读</el-button></template></el-table-column>
          </el-table></div>
        </section>
      </el-tab-pane>

      <el-tab-pane label="发送历史" name="deliveries">
        <section class="panel">
          <div class="panel-header"><div><h3>发送历史</h3><p>失败原因和最后尝试时间用于定位通知问题。</p></div></div>
          <div style="overflow-x:auto"><el-table :data="deliveries">
            <el-table-column prop="reminder_id" label="提醒 ID" min-width="150"/>
            <el-table-column label="渠道" width="150"><template #default="scope">{{ channelLabel(scope.row.channel) }}</template></el-table-column>
            <el-table-column label="状态" width="110"><template #default="scope"><el-tag :type="deliveryStatusType(scope.row.status)">{{ deliveryStatusText(scope.row.status) }}</el-tag></template></el-table-column>
            <el-table-column prop="attempt_count" label="尝试次数" width="100"/>
            <el-table-column prop="failure_reason" label="失败原因" min-width="260"/>
            <el-table-column label="最后尝试" width="180"><template #default="scope">{{ fmtDateTime(scope.row.last_attempt_at) }}</template></el-table-column>
          </el-table></div>
        </section>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="visible" :title="editing?.id ? '编辑提醒' : '新建提醒'" width="560px" :close-on-click-modal="false">
      <el-form v-if="editing" label-width="100px">
        <el-form-item label="任务名称">
          <el-select v-model="editing.task_id" filterable placeholder="请选择任务" :disabled="!!editing.id" style="width:100%">
            <el-option v-for="task in taskOptions" :key="task.id" :value="task.id" :label="task.title">
              <div class="task-option"><span>{{ task.title }}</span><small>{{ statusName[task.status] }} · {{ task.id }}</small></div>
            </el-option>
          </el-select>
          <div v-if="!taskOptions.length" class="permission-note">当前账号暂无可创建提醒的未删除任务。</div>
        </el-form-item>
        <el-form-item label="提醒提前">
          <div class="lead-editor">
            <el-input-number v-model="editing.lead_value" :min="1" :max="editing.lead_unit === 'SECOND' ? 86400 : 10080" :step="1" :precision="0" controls-position="right"/>
            <el-select v-model="editing.lead_unit" class="lead-unit-select"><el-option value="SECOND" label="秒"/><el-option value="MINUTE" label="分钟"/></el-select>
          </div>
          <div class="permission-note">秒级时间用于当前浏览器的站内弹窗；服务器接口仍按正整数分钟保存。</div>
        </el-form-item>
        <el-form-item label="通知渠道">
          <el-checkbox-group v-model="editing.channels" class="channel-options">
            <el-checkbox v-for="channel in displayChannels" :key="channel.channel" :value="channel.channel" :disabled="!channel.available">{{ channelLabel(channel.channel) }}</el-checkbox>
          </el-checkbox-group>
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="visible=false">取消</el-button><el-button type="primary" :loading="saving" :disabled="!editing?.task_id || !editing?.channels?.length" @click="save">保存提醒</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, toRaw } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { remindersApi } from '@/api/reminders'
import type { AvailableChannel, DeliveryStatus, NotificationDelivery, NotificationItem, Reminder, ReminderChannel, ReminderStatus, Task } from '@/types'
import { channelName, fmtDateTime, statusName } from '@/utils/format'
import {
  backendLeadMinutes,
  effectiveReminderTriggerTime,
  normalizeLeadValue,
  preferenceFromReminder,
  reminderLeadLabel,
  removeReminderPopupPreference,
  saveReminderPopupPreference,
  type ReminderLeadUnit,
} from '@/utils/reminder-popup'

interface ReminderEditor extends Partial<Reminder> {
  task_id: string
  channels: ReminderChannel[]
  lead_value: number
  lead_unit: ReminderLeadUnit
}

const tab = ref('rules')
const reminders = ref<Reminder[]>([])
const notifications = ref<NotificationItem[]>([])
const deliveries = ref<NotificationDelivery[]>([])
const channels = ref<AvailableChannel[]>([])
const taskOptions = ref<Task[]>([])
const createOptionsLoading = ref(false)
const saving = ref(false)
const visible = ref(false)
const editing = ref<ReminderEditor | null>(null)

const displayChannels = computed(() => channels.value.filter(item => item.channel !== 'EMAIL'))

async function load() {
  const [reminderResult, notificationResult, deliveryResult, channelResult, createOptions] = await Promise.all([
    remindersApi.list({ limit:100 }),
    remindersApi.notifications({ limit:100 }),
    remindersApi.deliveries({ limit:100 }),
    remindersApi.availableChannels(),
    remindersApi.createOptions(),
  ])
  reminders.value = reminderResult.items.filter(item => item.status !== 'CANCELLED')
  notifications.value = notificationResult.items
  deliveries.value = deliveryResult.items.filter(item => item.channel !== 'EMAIL')
  channels.value = channelResult.channels.filter(item => item.channel !== 'EMAIL')
  taskOptions.value = createOptions.tasks
}
async function loadCreateOptions() {
  const options = await remindersApi.createOptions()
  taskOptions.value = options.tasks
}
async function openCreate() {
  createOptionsLoading.value = true
  try {
    await Promise.all([loadCreateOptions(), remindersApi.availableChannels().then(result => { channels.value = result.channels.filter(item => item.channel !== 'EMAIL') })])
    editing.value = { task_id:taskOptions.value[0]?.id || '', lead_value:15, lead_unit:'MINUTE', channels:['IN_APP'] }
    visible.value = true
  } finally {
    createOptionsLoading.value = false
  }
}
async function edit(row:Reminder) {
  if (!taskOptions.value.length) await loadCreateOptions()
  const cloned = structuredClone(toRaw(row)) as ReminderEditor
  const preference = preferenceFromReminder(row)
  cloned.lead_value = preference.value
  cloned.lead_unit = preference.unit
  cloned.channels = visibleReminderChannels(cloned.channels)
  if (!cloned.channels.length) cloned.channels = ['IN_APP']
  editing.value = cloned
  visible.value = true
}
async function save() {
  if (!editing.value?.task_id) return ElMessage.warning('请选择任务名称')
  const selectedChannels = visibleReminderChannels(editing.value.channels)
  if (!selectedChannels.length) return ElMessage.warning('至少选择一个可用通知渠道')
  const leadUnit = editing.value.lead_unit
  const leadValue = normalizeLeadValue(editing.value.lead_value, leadUnit)
  const leadMinutes = backendLeadMinutes(leadValue, leadUnit)
  saving.value = true
  try {
    let saved:Reminder
    if (editing.value.id && editing.value.version !== undefined) {
      saved = await remindersApi.update(editing.value.id, editing.value.version, { lead_minutes:leadMinutes, channels:selectedChannels })
    } else {
      saved = await remindersApi.create({ task_id:editing.value.task_id, lead_minutes:leadMinutes, channels:selectedChannels })
    }
    if (selectedChannels.includes('IN_APP')) saveReminderPopupPreference(saved.id, leadValue, leadUnit)
    else removeReminderPopupPreference(saved.id)
    visible.value = false
    await load()
    ElMessage.success(editing.value.id ? '提醒已更新' : '提醒已创建')
  } finally {
    saving.value = false
  }
}
async function remove(row:Reminder) {
  await ElMessageBox.confirm('确认取消该提醒？取消后该条提醒规则将从列表中移除。', '取消提醒')
  await remindersApi.remove(row.id)
  reminders.value = reminders.value.filter(item => item.id !== row.id)
  removeReminderPopupPreference(row.id)
  ElMessage.success('提醒已取消')
}
async function markRead(id:string) { await remindersApi.markRead(id); await load() }
function channelLabel(value:ReminderChannel) { return channelName[value] }
function taskTitle(taskId:string) { return taskOptions.value.find(task => task.id === taskId)?.title || taskId }
function visibleReminderChannels(values:ReminderChannel[] = []) { return values.filter(channel => channel !== 'EMAIL') }
function reminderStatusText(value:ReminderStatus) { return ({ ACTIVE:'生效中', EXPIRED:'已过期', CANCELLED:'已取消' } as const)[value] }
function deliveryStatusText(value:DeliveryStatus) { return ({ PENDING:'等待', SENDING:'发送中', SENT:'已发送', RETRYING:'重试中', DEGRADED:'已降级', FAILED:'发送失败', READ:'已读' } as const)[value] }
function deliveryStatusType(value:DeliveryStatus) { return value === 'SENT' || value === 'READ' ? 'success' : value === 'FAILED' ? 'danger' : value === 'RETRYING' || value === 'DEGRADED' ? 'warning' : 'info' }
function effectiveTriggerText(reminder:Reminder) {
  const value = effectiveReminderTriggerTime(reminder)
  return Number.isFinite(value) ? fmtDateTime(new Date(value).toISOString()) : '未设置'
}

onMounted(load)
</script>

<style scoped>
.task-reference strong,.task-reference small{display:block}.task-reference strong{color:var(--fp-color-text-strong);font-size:13px}.task-reference small{margin-top:2px;color:var(--fp-color-text-muted);font-family:var(--fp-font-mono);font-size:10px}.task-option{display:flex;align-items:center;justify-content:space-between;gap:18px;width:100%}.task-option span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.task-option small{flex:0 0 auto;color:var(--fp-color-text-muted);font-family:var(--fp-font-mono);font-size:10px}.channel-options{display:flex;flex-wrap:wrap;gap:8px 18px}.lead-editor{display:grid;grid-template-columns:minmax(0,1fr) 110px;gap:10px;width:100%}.lead-editor :deep(.el-input-number){width:100%}.lead-unit-select{width:110px}
</style>
