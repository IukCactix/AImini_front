<template>
  <Teleport to="body">
    <Transition name="reminder-popup">
      <aside v-if="current" class="in-app-reminder-popup" role="alertdialog" aria-live="assertive" aria-label="任务提醒">
        <div class="popup-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></svg>
        </div>
        <div class="popup-content">
          <div class="popup-kicker">站内提醒</div>
          <strong class="popup-title">{{ current.task.title }}</strong>
          <div class="popup-time-grid">
            <span>任务到期</span><b>{{ dueTimeText(current.task) }}</b>
            <span>提醒时间</span><b>{{ fmtDateTime(new Date(current.triggerAt).toISOString()) }}</b>
          </div>
          <div class="popup-actions">
            <button type="button" class="popup-button is-secondary" @click="dismissCurrent">知道了</button>
            <button type="button" class="popup-button is-primary" @click="openTask">查看任务</button>
          </div>
        </div>
        <button type="button" class="popup-close" aria-label="关闭提醒" @click="dismissCurrent">×</button>
      </aside>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { remindersApi } from '@/api/reminders'
import type { Reminder, Task } from '@/types'
import { fmtDateTime } from '@/utils/format'
import { effectiveReminderTriggerTime, reminderPreferenceChangeEvent } from '@/utils/reminder-popup'

interface PopupItem {
  reminder: Reminder
  task: Task
  triggerAt: number
}

const router = useRouter()
const current = ref<PopupItem | null>(null)
const reminders = ref<Reminder[]>([])
const tasks = ref<Task[]>([])
const refreshing = ref(false)
let refreshTimer:number | null = null
let tickTimer:number | null = null

const SHOWN_KEY = 'flowpilot.in_app_reminder_popup_shown.v1'
const DISPLAY_WINDOW_MS = 5 * 60 * 1000

function readShownKeys() {
  if (typeof window === 'undefined') return new Set<string>()
  try {
    const value = window.sessionStorage.getItem(SHOWN_KEY)
    const parsed = value ? JSON.parse(value) : []
    return new Set<string>(Array.isArray(parsed) ? parsed : [])
  } catch {
    return new Set<string>()
  }
}

function writeShownKeys(keys:Set<string>) {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(SHOWN_KEY, JSON.stringify([...keys].slice(-200)))
  } catch {
    // WebView 禁用 sessionStorage 时仍可展示提醒，只是不做会话内去重。
  }
}

function popupKey(item:PopupItem) {
  return `${item.reminder.id}:${item.triggerAt}`
}

async function refreshData() {
  if (refreshing.value) return
  refreshing.value = true
  try {
    const [reminderResult, createOptions] = await Promise.all([
      remindersApi.list({ limit:100 }),
      remindersApi.createOptions(),
    ])
    reminders.value = reminderResult.items.filter(item => item.status !== 'CANCELLED' && item.channels.includes('IN_APP'))
    tasks.value = createOptions.tasks
    checkDueReminders()
  } catch {
    // 顶部提醒属于增强展示；接口暂时不可用时不影响主页面。
  } finally {
    refreshing.value = false
  }
}

function checkDueReminders() {
  if (current.value) return
  const now = Date.now()
  const taskMap = new Map(tasks.value.map(task => [task.id, task]))
  const shownKeys = readShownKeys()
  const dueItems = reminders.value
    .map(reminder => {
      const task = taskMap.get(reminder.task_id)
      const triggerAt = effectiveReminderTriggerTime(reminder)
      return task && Number.isFinite(triggerAt) ? { reminder, task, triggerAt } : null
    })
    .filter((item): item is PopupItem => Boolean(item))
    .filter(item => now >= item.triggerAt && now - item.triggerAt <= DISPLAY_WINDOW_MS)
    .filter(item => !shownKeys.has(popupKey(item)))
    .sort((a, b) => a.triggerAt - b.triggerAt)

  if (dueItems.length) current.value = dueItems[0]
}

function markCurrentShown() {
  if (!current.value) return
  const keys = readShownKeys()
  keys.add(popupKey(current.value))
  writeShownKeys(keys)
}

function dismissCurrent() {
  markCurrentShown()
  current.value = null
  window.setTimeout(checkDueReminders, 120)
}

async function openTask() {
  if (!current.value) return
  const taskId = current.value.task.id
  dismissCurrent()
  await router.push(`/tasks/${taskId}`)
}

function dueTimeText(task:Task) {
  const value = task.deadline_at || task.planned_end_at || task.planned_start_at
  return value ? fmtDateTime(value) : '未设置'
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') void refreshData()
}

onMounted(() => {
  void refreshData()
  refreshTimer = window.setInterval(refreshData, 30000)
  tickTimer = window.setInterval(checkDueReminders, 1000)
  window.addEventListener(reminderPreferenceChangeEvent(), refreshData)
  window.addEventListener('focus', refreshData)
  document.addEventListener('visibilitychange', handleVisibilityChange)
})

onBeforeUnmount(() => {
  if (refreshTimer) window.clearInterval(refreshTimer)
  if (tickTimer) window.clearInterval(tickTimer)
  window.removeEventListener(reminderPreferenceChangeEvent(), refreshData)
  window.removeEventListener('focus', refreshData)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})
</script>

<style scoped>
.in-app-reminder-popup{position:fixed;z-index:4000;top:84px;left:50%;display:grid;grid-template-columns:42px minmax(0,1fr) 28px;gap:12px;width:min(440px,calc(100vw - 28px));padding:16px;border:1px solid rgba(211,218,234,.96);border-radius:18px;background:rgba(255,255,255,.98);box-shadow:0 22px 60px rgba(28,39,73,.2);transform:translateX(-50%);backdrop-filter:blur(18px)}
.popup-icon{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;color:#fff;background:linear-gradient(145deg,#625de8,#7f79f1);box-shadow:0 10px 24px rgba(91,87,220,.24)}.popup-icon svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.popup-content{min-width:0}.popup-kicker{margin-top:1px;color:#8a92a4;font-size:10px;font-weight:750;letter-spacing:.1em}.popup-title{display:block;margin-top:4px;overflow:hidden;color:#20283a;font-size:16px;line-height:1.45;text-overflow:ellipsis;white-space:nowrap}.popup-time-grid{display:grid;grid-template-columns:62px minmax(0,1fr);gap:5px 10px;margin-top:10px;color:#8a92a4;font-size:12px}.popup-time-grid b{overflow:hidden;color:#4d5669;font-weight:600;text-overflow:ellipsis;white-space:nowrap}.popup-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:13px}.popup-button{height:32px;padding:0 13px;border-radius:9px;font-size:12px;font-weight:650;cursor:pointer}.popup-button.is-secondary{border:1px solid #dfe3ec;background:#fff;color:#596174}.popup-button.is-primary{border:1px solid #5b57dc;background:#5b57dc;color:#fff;box-shadow:0 7px 16px rgba(91,87,220,.17)}.popup-close{display:grid;place-items:center;width:28px;height:28px;padding:0;border:0;border-radius:8px;background:transparent;color:#959dad;font-size:22px;line-height:1;cursor:pointer}.popup-close:hover{background:#f1f3f7;color:#596174}.reminder-popup-enter-active,.reminder-popup-leave-active{transition:opacity .24s ease,transform .28s cubic-bezier(.2,.8,.2,1)}.reminder-popup-enter-from,.reminder-popup-leave-to{opacity:0;transform:translate(-50%,-18px) scale(.98)}
@media(max-width:767px){.in-app-reminder-popup{top:68px;grid-template-columns:38px minmax(0,1fr) 26px;padding:13px;border-radius:16px}.popup-icon{width:38px;height:38px}.popup-title{font-size:15px}.popup-actions{justify-content:stretch}.popup-button{flex:1}}
</style>
