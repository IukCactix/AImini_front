import type { Reminder } from '@/types'

export type ReminderLeadUnit = 'SECOND' | 'MINUTE'

export interface ReminderPopupPreference {
  value: number
  unit: ReminderLeadUnit
  updated_at: string
}

const STORAGE_KEY = 'flowpilot.in_app_reminder_popup_preferences.v1'
const CHANGE_EVENT = 'flowpilot:reminder-popup-preference-changed'

function storageAvailable() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

function readAll(): Record<string, ReminderPopupPreference> {
  if (!storageAvailable()) return {}
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    if (!value) return {}
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeAll(value: Record<string, ReminderPopupPreference>) {
  if (!storageAvailable()) return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {
    // 部分 WebView 或隐私模式可能禁止 localStorage；不阻断提醒接口。
  }
}

export function getReminderPopupPreference(reminderId: string): ReminderPopupPreference | null {
  return readAll()[reminderId] || null
}

export function saveReminderPopupPreference(reminderId: string, value: number, unit: ReminderLeadUnit) {
  const preferences = readAll()
  preferences[reminderId] = {
    value: normalizeLeadValue(value, unit),
    unit,
    updated_at: new Date().toISOString(),
  }
  writeAll(preferences)
  notifyPreferenceChanged()
}

export function removeReminderPopupPreference(reminderId: string) {
  const preferences = readAll()
  if (!(reminderId in preferences)) return
  delete preferences[reminderId]
  writeAll(preferences)
  notifyPreferenceChanged()
}

export function reminderLeadSeconds(reminder: Reminder) {
  const preference = getReminderPopupPreference(reminder.id)
  if (!preference) return Math.max(60, reminder.lead_minutes * 60)
  return preference.unit === 'SECOND' ? preference.value : preference.value * 60
}

export function effectiveReminderTriggerTime(reminder: Reminder) {
  const backendTrigger = Date.parse(reminder.trigger_at)
  if (!Number.isFinite(backendTrigger)) return Number.NaN
  const backendLeadSeconds = reminder.lead_minutes * 60
  const localLeadSeconds = reminderLeadSeconds(reminder)
  return backendTrigger + (backendLeadSeconds - localLeadSeconds) * 1000
}

export function reminderLeadLabel(reminder: Reminder) {
  const preference = getReminderPopupPreference(reminder.id)
  if (preference?.unit === 'SECOND') return `提前 ${preference.value} 秒`
  const minutes = preference?.value ?? reminder.lead_minutes
  if (minutes >= 1440 && minutes % 1440 === 0) return `提前 ${minutes / 1440} 天`
  if (minutes >= 60 && minutes % 60 === 0) return `提前 ${minutes / 60} 小时`
  return `提前 ${minutes} 分钟`
}

export function backendLeadMinutes(value: number, unit: ReminderLeadUnit) {
  const normalized = normalizeLeadValue(value, unit)
  if (unit === 'MINUTE') return normalized
  return Math.max(1, Math.ceil(normalized / 60))
}

export function preferenceFromReminder(reminder: Reminder): Pick<ReminderPopupPreference, 'value' | 'unit'> {
  const preference = getReminderPopupPreference(reminder.id)
  if (preference) return { value: preference.value, unit: preference.unit }
  return { value: reminder.lead_minutes, unit: 'MINUTE' }
}

export function normalizeLeadValue(value: number, unit: ReminderLeadUnit) {
  const numeric = Number.isFinite(Number(value)) ? Math.round(Number(value)) : 1
  if (unit === 'SECOND') return Math.min(86400, Math.max(1, numeric))
  return Math.min(10080, Math.max(1, numeric))
}

export function reminderPreferenceChangeEvent() {
  return CHANGE_EVENT
}

function notifyPreferenceChanged() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT))
}
