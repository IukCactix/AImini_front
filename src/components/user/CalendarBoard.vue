<template>
  <div class="calendar-board">
    <template v-if="view === 'MONTH'">
      <div class="month-weekdays" aria-hidden="true">
        <span v-for="label in weekdayLabels" :key="label">{{ label }}</span>
      </div>
      <div class="month-grid">
        <div v-for="cell in monthCells" :key="cell.key" class="month-cell" :class="{ 'is-placeholder': !cell.day, 'is-today': cell.day?.date === today }">
          <template v-if="cell.day">
            <div class="month-cell__head">
              <strong>{{ dayNumber(cell.day.date) }}</strong>
              <span>{{ cell.day.task_count }} 项</span>
            </div>
            <div v-if="cell.day.overdue_count" class="month-cell__overdue">逾期 {{ cell.day.overdue_count }}</div>
            <div v-else-if="cell.day.task_count" class="month-cell__summary">已有任务安排</div>
            <div v-else class="month-cell__empty">暂无任务</div>
          </template>
        </div>
      </div>
    </template>

    <template v-else>
      <div class="timeline-shell" :style="timelineGridStyle">
        <div class="timeline-corner">时间</div>
        <div v-for="day in calendar.days" :key="day.date" class="timeline-day-head" :class="{ 'is-today': day.date === today }">
          <strong>{{ weekday(day.date) }}</strong>
          <span>{{ shortDate(day.date) }}</span>
          <small>{{ day.task_count }} 项</small>
        </div>

        <div class="time-axis" :style="{ height: `${timelineHeight}px` }">
          <div
            v-for="hour in hours"
            :key="hour"
            class="time-label"
            :class="{ 'is-last': hour === endHour }"
            :style="{ top: `${hour * hourHeight}px` }"
          >{{ formatHour(hour) }}</div>
        </div>

        <div
          v-for="day in calendar.days"
          :key="`column-${day.date}`"
          class="timeline-column"
          :class="{ 'is-today': day.date === today }"
          :style="{ height: `${timelineHeight}px`, backgroundSize: `100% ${hourHeight}px` }"
        >
          <div v-for="hour in hours" :key="`${day.date}-${hour}`" class="time-line" :style="{ top: `${hour * hourHeight}px` }"></div>
          <button
            v-for="segment in segmentsForDay(day.date)"
            :key="segment.key"
            type="button"
            class="calendar-event"
            :class="[statusClass(segment.task.status), { 'is-continuation': segment.continuesBefore || segment.continuesAfter }]"
            :style="eventStyle(segment)"
            :title="`${segment.task.title} ${segmentTime(segment)}`"
            :aria-label="`${segment.task.title}，${segmentTime(segment)}，${statusText(segment.task.status)}`"
            @click="emit('open-task', segment.task.id)"
          >
            <strong>{{ segment.task.title }}</strong>
            <span>{{ segmentTime(segment) }}</span>
            <small v-if="segment.continuesBefore || segment.continuesAfter">{{ continuationText(segment) }}</small>
          </button>
          <div v-if="!segmentsForDay(day.date).length" class="timeline-empty">当天暂无已排期任务</div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import dayjs, { type Dayjs } from 'dayjs'
import type { CalendarData, CalendarDay, CalendarTaskSummary, CalendarView, TaskStatus } from '@/types'

interface TimelineSegment {
  key:string
  task:CalendarTaskSummary
  dayStart:Dayjs
  start:Dayjs
  end:Dayjs
  continuesBefore:boolean
  continuesAfter:boolean
}

const props = defineProps<{ calendar:CalendarData; view:CalendarView }>()
const emit = defineEmits<{ (event:'open-task', taskId:string):void }>()

const startHour = 0
const endHour = 24
const hourHeight = 60
const timelineHeight = (endHour - startHour) * hourHeight
const hours = Array.from({ length:endHour - startHour + 1 }, (_, index) => startHour + index)
const weekdayLabels = ['周一','周二','周三','周四','周五','周六','周日']
const today = dayjs().format('YYYY-MM-DD')

const timelineGridStyle = computed(() => ({
  gridTemplateColumns:`64px repeat(${Math.max(1, props.calendar.days.length)}, minmax(168px, 1fr))`,
  minWidth:`${64 + Math.max(1, props.calendar.days.length) * 168}px`,
}))

const timelineTasks = computed<CalendarTaskSummary[]>(() => {
  const byId = new Map<string, CalendarTaskSummary>()
  props.calendar.days.forEach(day => (day.tasks || []).forEach(task => byId.set(task.id, task)))
  return [...byId.values()]
})

const monthCells = computed<Array<{ key:string; day:CalendarDay | null }>>(() => {
  const first = props.calendar.days[0]
  if (!first) return []
  const mondayFirstOffset = (dayjs(first.date).day() + 6) % 7
  const cells:Array<{ key:string; day:CalendarDay | null }> = []
  for (let index = 0; index < mondayFirstOffset; index += 1) cells.push({ key:`blank-start-${index}`, day:null })
  props.calendar.days.forEach(day => cells.push({ key:day.date, day }))
  while (cells.length % 7 !== 0) cells.push({ key:`blank-end-${cells.length}`, day:null })
  return cells
})

function segmentsForDay(date:string):TimelineSegment[] {
  const dayStart = dayjs(date).startOf('day')
  const dayEnd = dayStart.add(1, 'day')
  return timelineTasks.value.flatMap(task => {
    if (!task.planned_start_at || !task.planned_end_at) return []
    const originalStart = dayjs(task.planned_start_at)
    const originalEnd = dayjs(task.planned_end_at)
    if (!originalStart.isValid() || !originalEnd.isValid() || !originalEnd.isAfter(originalStart)) return []
    if (!originalStart.isBefore(dayEnd) || !originalEnd.isAfter(dayStart)) return []
    const start = originalStart.isAfter(dayStart) ? originalStart : dayStart
    const end = originalEnd.isBefore(dayEnd) ? originalEnd : dayEnd
    return [{
      key:`${task.id}-${date}`,
      task,
      dayStart,
      start,
      end,
      continuesBefore:originalStart.isBefore(dayStart),
      continuesAfter:originalEnd.isAfter(dayEnd),
    }]
  })
}

function weekday(value:string) { return ['周日','周一','周二','周三','周四','周五','周六'][dayjs(value).day()] }
function shortDate(value:string) { return dayjs(value).format('MM/DD') }
function dayNumber(value:string) { return dayjs(value).format('D') }
function formatHour(hour:number) { return `${String(hour).padStart(2, '0')}:00` }
function statusText(status:TaskStatus) { return ({ PENDING:'待开始', IN_PROGRESS:'进行中', DONE:'已完成', CANCELLED:'已取消' } as const)[status] }
function statusClass(status:TaskStatus) { return `is-${status.toLowerCase().replace('_', '-')}` }
function segmentTime(segment:TimelineSegment) {
  const startText = segment.continuesBefore ? '00:00' : segment.start.format('HH:mm')
  const endText = segment.continuesAfter ? '24:00' : segment.end.format('HH:mm')
  return `${startText}–${endText}`
}
function continuationText(segment:TimelineSegment) {
  if (segment.continuesBefore && segment.continuesAfter) return '跨日任务'
  if (segment.continuesBefore) return '承接前一日'
  return '延续至次日'
}
function eventStyle(segment:TimelineSegment) {
  const startMinutes = Math.max(0, segment.start.diff(segment.dayStart, 'minute', true))
  const endMinutes = Math.min(24 * 60, segment.end.diff(segment.dayStart, 'minute', true))
  const top = (startMinutes / 60) * hourHeight
  const exactHeight = ((Math.max(startMinutes + 1, endMinutes) - startMinutes) / 60) * hourHeight
  const height = Math.max(44, exactHeight - 4)
  return { top:`${top + 2}px`, height:`${height}px` }
}
</script>

<style scoped>
.calendar-board{width:100%;overflow:auto;border:1px solid var(--fp-color-border);border-radius:12px;background:#fff}.timeline-shell{display:grid;grid-template-rows:74px auto;position:relative}.timeline-corner{display:flex;align-items:flex-end;justify-content:center;padding-bottom:12px;color:var(--fp-color-text-muted);font-size:12px;border-right:1px solid var(--fp-color-border);border-bottom:1px solid var(--fp-color-border);background:var(--fp-color-surface-subtle)}
.timeline-day-head{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border-right:1px solid var(--fp-color-border);border-bottom:1px solid var(--fp-color-border);background:#fff;position:sticky;top:0;z-index:5}.timeline-day-head strong{color:var(--fp-color-text-strong);font-size:14px}.timeline-day-head span{color:var(--fp-color-text-muted);font-size:12px;font-variant-numeric:tabular-nums}.timeline-day-head small{color:var(--fp-color-text-disabled);font-size:10px}.timeline-day-head.is-today{background:var(--fp-color-brand-50)}.timeline-day-head.is-today strong{color:var(--fp-color-brand-700)}
.time-axis{position:relative;border-right:1px solid var(--fp-color-border);background:#fff}.time-label{position:absolute;right:10px;transform:translateY(-50%);color:var(--fp-color-text-disabled);font-size:11px;font-variant-numeric:tabular-nums}.time-label.is-last{transform:translateY(-100%)}.timeline-column{position:relative;border-right:1px solid var(--fp-color-border);background-image:linear-gradient(to bottom,transparent 0,transparent calc(100% - 1px),rgba(228,231,236,.55) 100%);background-repeat:repeat-y}.timeline-column.is-today{background-color:rgba(244,247,255,.58)}.time-line{position:absolute;left:0;right:0;height:1px;background:var(--fp-color-border);opacity:.72}.calendar-event{position:absolute;left:7px;right:7px;z-index:2;display:flex;flex-direction:column;align-items:flex-start;gap:1px;overflow:hidden;min-height:44px;padding:4px 7px;border:0;border-left:3px solid var(--fp-color-brand-600);border-radius:8px;color:#254c9e;background:#e9f0ff;text-align:left;cursor:pointer;box-shadow:0 2px 6px rgba(16,24,40,.08);transition:border-color var(--fp-duration-fast),background-color var(--fp-duration-fast)}.calendar-event:hover{z-index:4;overflow:visible;background:#dce8ff;box-shadow:0 6px 18px rgba(16,24,40,.16)}.calendar-event:focus-visible{z-index:4;outline:none;box-shadow:var(--fp-focus-ring),0 2px 6px rgba(16,24,40,.08)}.calendar-event strong{display:-webkit-box;max-width:100%;overflow:hidden;color:inherit;font-size:12px;line-height:14px;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word}.calendar-event span{font-size:10px;line-height:12px;font-variant-numeric:tabular-nums;white-space:nowrap;opacity:.9}.calendar-event small{font-size:9px;line-height:10px;white-space:nowrap;opacity:.76}.calendar-event.is-continuation{border-style:solid;border-bottom:2px dashed currentColor}.calendar-event.is-in-progress{border-left-color:#3568d4;background:#e9f0ff;color:#254c9e}.calendar-event.is-done{border-left-color:#07845a;background:#ddf7ec;color:#056643}.calendar-event.is-cancelled{border-left-color:#667085;background:#eaecf0;color:#475467}.timeline-empty{position:absolute;top:20px;left:0;right:0;color:var(--fp-color-text-disabled);font-size:11px;text-align:center}
.month-weekdays{display:grid;grid-template-columns:repeat(7,minmax(110px,1fr));min-width:770px;border-bottom:1px solid var(--fp-color-border);background:var(--fp-color-surface-subtle)}.month-weekdays span{padding:11px;text-align:center;color:var(--fp-color-text-muted);font-size:12px;font-weight:650;border-right:1px solid var(--fp-color-border)}.month-grid{display:grid;grid-template-columns:repeat(7,minmax(110px,1fr));min-width:770px}.month-cell{min-height:126px;padding:10px;border-right:1px solid var(--fp-color-border);border-bottom:1px solid var(--fp-color-border);background:#fff}.month-cell.is-placeholder{background:#fafbfc}.month-cell.is-today{background:var(--fp-color-brand-50);box-shadow:inset 0 0 0 2px rgba(53,104,212,.22)}.month-cell__head{display:flex;align-items:center;justify-content:space-between}.month-cell__head strong{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;color:var(--fp-color-text-strong);font-size:13px}.month-cell.is-today .month-cell__head strong{color:#fff;background:var(--fp-color-brand-600)}.month-cell__head span{color:var(--fp-color-text-muted);font-size:11px}.month-cell__overdue,.month-cell__summary,.month-cell__empty{margin-top:12px;padding:7px 8px;border-radius:7px;font-size:11px}.month-cell__overdue{color:#9b251b;background:#fee4e2}.month-cell__summary{color:#254c9e;background:#e9f0ff}.month-cell__empty{color:var(--fp-color-text-disabled);background:var(--fp-color-surface-subtle)}
@media(max-width:767px){.calendar-event{left:4px;right:4px;padding:5px 6px}.timeline-shell{grid-template-rows:64px auto}.month-cell{min-height:108px}}
@media(prefers-reduced-motion:reduce){.calendar-event{transition:none}}
</style>
