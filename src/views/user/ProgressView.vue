<template>
  <div class="page page-wide board-page">
    <div class="board-page-head">
      <div><div class="page-eyebrow">TASK BOARD</div><h1>任务看板</h1></div>
    </div>

    <div class="board-metric-row">
      <div v-for="m in metrics" :key="m.label" class="board-metric" :class="{'is-danger':m.label.includes('逾期')&&Number(m.value)>0}"><span>{{m.label}}</span><strong>{{m.value}}</strong></div>
    </div>

    <section class="kanban-shell">
      <div class="kanban-topbar">
        <div class="kanban-view-title"><span class="kanban-view-icon">▦</span><strong>看板视图</strong><small>按任务状态自动分组</small></div>
        <div class="kanban-legend"><span><i class="is-high"></i>高</span><span><i class="is-medium"></i>中</span><span><i class="is-low"></i>低</span></div>
      </div>
      <div class="kanban-scroller">
        <div class="kanban-board">
          <section v-for="column in columns" :key="column.status" class="kanban-column">
            <div class="kanban-column__head">
              <div><span class="column-dot" :class="`is-${column.tone}`"></span><strong>{{ column.label }}</strong><em>{{ column.items.length }}</em></div>
              <button type="button" aria-label="更多">•••</button>
            </div>
            <div class="kanban-card-list">
              <article v-for="task in column.items" :key="task.id" class="kanban-card" :class="{'is-overdue':task.overdue}" @click="$router.push(`/tasks/${task.id}`)">
                <div class="kanban-card__top"><span class="priority-chip" :class="`is-${String(task.priority).toLowerCase()}`">{{ priorityText(task.priority) }}</span><span v-if="task.overdue" class="risk-chip">逾期</span></div>
                <h3>{{task.title}}</h3>
                <p>{{task.description||'暂无任务描述'}}</p>
                <div class="kanban-card__meta"><span>◷ {{fmtMinutes(task.estimated_minutes)}}</span><span>{{dateLabel(task)}}</span></div>
                <div class="kanban-progress"><span><i :style="{width:`${task.progress}%`}"></i></span><strong>{{task.progress}}%</strong></div>
                <div class="kanban-card__foot"><div class="mini-avatar">{{ task.title.slice(0,1) }}</div><span>更新于 {{fmtDateTime(task.updated_at)}}</span><button type="button" @click.stop="$router.push(`/tasks/${task.id}`)">→</button></div>
              </article>
              <div v-if="!column.items.length" class="kanban-empty">暂无任务</div>
            </div>
          </section>
        </div>
      </div>
    </section>
  </div>
</template>
<script setup lang="ts">
import { computed,onMounted,ref } from 'vue'
import dayjs from 'dayjs'
import { dashboardApi,tasksApi } from '@/api/tasks'
import type { DashboardOverview,Task,TaskStatus } from '@/types'
import { fmtDateTime,fmtMinutes,priorityText } from '@/utils/format'
const stats=ref<DashboardOverview>({total:0,pending:0,in_progress:0,done:0,overdue:0})
const tasks=ref<Task[]>([])
const metrics=computed(()=>[{label:'总任务',value:stats.value.total},{label:'待开始',value:stats.value.pending},{label:'进行中',value:stats.value.in_progress},{label:'已完成',value:stats.value.done},{label:'逾期',value:stats.value.overdue}])
const columns=computed(()=>[
  {status:'PENDING' as TaskStatus,label:'待处理',tone:'pending',items:tasks.value.filter(item=>item.status==='PENDING')},
  {status:'IN_PROGRESS' as TaskStatus,label:'进行中',tone:'progress',items:tasks.value.filter(item=>item.status==='IN_PROGRESS')},
  {status:'DONE' as TaskStatus,label:'已完成',tone:'done',items:tasks.value.filter(item=>item.status==='DONE')},
  {status:'CANCELLED' as TaskStatus,label:'已取消',tone:'cancelled',items:tasks.value.filter(item=>item.status==='CANCELLED')},
])
async function load(){const [s,t]=await Promise.all([dashboardApi.overview(),tasksApi.list({limit:100}).then(x=>x.items)]);stats.value=s;tasks.value=t}
function dateLabel(task:Task){const value=task.deadline_at||task.planned_end_at||task.planned_start_at;return value?`▣ ${dayjs(value).format('M月D日')}`:'未排期'}
onMounted(load)
</script>
<style scoped>
.board-page{padding-top:24px}.board-page-head{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;margin-bottom:16px}.board-page-head h1{margin:0;color:#272e3d;font-size:28px;letter-spacing:-.04em}.board-page-head p{margin:6px 0 0;color:#9299a7}.board-head-actions{display:flex;align-items:center;gap:9px}.board-search{display:flex;align-items:center;gap:7px;width:220px;height:36px;padding:0 10px;border:1px solid #e2e5eb;border-radius:9px;background:#fff;color:#a0a6b1}.board-search input{min-width:0;flex:1;border:0;outline:0;background:transparent;color:#8e95a2;font-size:10px}.board-metric-row{display:flex;gap:8px;margin-bottom:13px;overflow:auto}.board-metric{display:flex;align-items:center;gap:12px;min-width:125px;padding:10px 13px;border:1px solid #e5e7ed;border-radius:10px;background:#fff}.board-metric span{color:#949ba8;font-size:9px}.board-metric strong{margin-left:auto;color:#333a49;font-size:17px}.board-metric.is-danger strong{color:#d44b54}.kanban-shell{overflow:hidden;border:1px solid #e2e5eb;border-radius:15px;background:#f4f5f7;box-shadow:0 8px 25px rgba(36,45,70,.05)}.kanban-topbar{display:flex;align-items:center;justify-content:space-between;gap:15px;height:57px;padding:0 17px;border-bottom:1px solid #e2e5eb;background:#fff}.kanban-view-title{display:flex;align-items:center;gap:8px}.kanban-view-icon{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;background:#efedff;color:#5d58d9}.kanban-view-title strong{color:#343b49;font-size:12px}.kanban-view-title small{color:#a0a6b2;font-size:9px}.kanban-legend{display:flex;gap:13px;color:#8d94a2;font-size:9px}.kanban-legend span{display:flex;align-items:center;gap:5px}.kanban-legend i{width:7px;height:7px;border-radius:50%}.kanban-legend .is-high{background:#e0525c}.kanban-legend .is-medium{background:#e5ab3e}.kanban-legend .is-low{background:#68b99a}.kanban-scroller{overflow:auto}.kanban-board{display:grid;grid-template-columns:repeat(4,minmax(260px,1fr));gap:11px;min-width:1110px;padding:13px}.kanban-column{min-height:580px;border:1px solid #e1e4e9;border-radius:12px;background:#f8f9fa}.kanban-column__head{display:flex;align-items:center;justify-content:space-between;height:47px;padding:0 12px;border-bottom:1px solid #e6e8ed}.kanban-column__head>div{display:flex;align-items:center;gap:7px}.kanban-column__head strong{color:#4d5565;font-size:11px}.kanban-column__head em{display:grid;place-items:center;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:#e9ebef;color:#8c93a0;font-size:9px;font-style:normal}.kanban-column__head button{border:0;background:transparent;color:#9aa1ad}.column-dot{width:8px;height:8px;border-radius:50%}.column-dot.is-pending{background:#e8b94b}.column-dot.is-progress{background:#6d8de5}.column-dot.is-done{background:#58bd91}.column-dot.is-cancelled{background:#b6bbc5}.kanban-card-list{display:flex;flex-direction:column;gap:9px;padding:9px}.kanban-card{padding:13px;border:1px solid #e2e5ea;border-radius:10px;background:#fff;box-shadow:0 2px 6px rgba(35,43,64,.035);cursor:pointer;transition:transform .15s ease,box-shadow .15s ease,border-color .15s ease}.kanban-card:hover{transform:translateY(-2px);border-color:#d1d2ef;box-shadow:0 10px 22px rgba(45,52,84,.09)}.kanban-card.is-overdue{border-left:3px solid #df545c}.kanban-card__top{display:flex;align-items:center;justify-content:space-between}.priority-chip,.risk-chip{display:inline-flex;align-items:center;min-height:20px;padding:0 7px;border-radius:999px;font-size:8px;font-weight:700}.priority-chip.is-high{color:#bc3d45;background:#fee8ea}.priority-chip.is-medium{color:#a66d15;background:#fff2d8}.priority-chip.is-low{color:#377e68;background:#e5f6ef}.risk-chip{color:#c8444c;background:#fff0f1}.kanban-card h3{margin:11px 0 5px;color:#343b4a;font-size:12px;line-height:1.45}.kanban-card p{display:-webkit-box;overflow:hidden;margin:0;color:#9299a6;font-size:9px;line-height:1.55;-webkit-line-clamp:2;-webkit-box-orient:vertical}.kanban-card__meta{display:flex;justify-content:space-between;margin-top:12px;color:#8f96a3;font-size:9px}.kanban-progress{display:flex;align-items:center;gap:8px;margin-top:10px}.kanban-progress>span{height:5px;flex:1;overflow:hidden;border-radius:99px;background:#eceef2}.kanban-progress i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#6761df,#68a2e2)}.kanban-progress strong{color:#7e8594;font-size:8px}.kanban-card__foot{display:flex;align-items:center;gap:7px;margin-top:11px;padding-top:9px;border-top:1px solid #eff0f3}.mini-avatar{display:grid;place-items:center;width:21px;height:21px;border-radius:50%;background:#e9e7ff;color:#5d58d6;font-size:8px;font-weight:700}.kanban-card__foot span{min-width:0;flex:1;overflow:hidden;color:#a1a7b2;font-size:8px;text-overflow:ellipsis;white-space:nowrap}.kanban-card__foot button{border:0;background:transparent;color:#6b6ed8}.kanban-empty{padding:45px 15px;text-align:center;color:#b0b5bf;font-size:10px}
@media(max-width:767px){.board-page-head{flex-direction:column}.board-head-actions,.board-search{width:100%}.board-head-actions .el-button{flex:0 0 auto}.kanban-topbar{align-items:flex-start;height:auto;padding-block:13px;flex-direction:column}.kanban-board{grid-template-columns:repeat(4,270px);min-width:max-content}.kanban-column{min-height:520px}}
</style>
