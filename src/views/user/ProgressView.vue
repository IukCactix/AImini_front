<template>
  <div class="page">
    <div class="page-header">
      <div><div class="page-eyebrow">U-005 · EXECUTION</div><h1 class="page-title">执行进度</h1><p class="page-subtitle">查看任务状态、完成比例和实际投入，所有数据以后端结果为准。</p></div>
      <div class="page-actions"><el-button @click="load">刷新进度</el-button></div>
    </div>
    <div class="card-grid" style="margin-bottom:16px">
      <div v-for="m in metrics" :key="m.label" class="metric-card" :class="{'is-danger':m.label.includes('逾期')&&Number(m.value)>0}"><span class="metric-label">{{m.label}}</span><div class="value">{{m.value}}</div></div>
    </div>
    <section class="panel">
      <div class="panel-header"><div><h3>任务执行明细</h3><p>点击任务名称进入详情，查看完整时间、状态和进度。</p></div></div>
      <div style="overflow-x:auto">
        <el-table :data="tasks">
          <el-table-column label="任务" min-width="220"><template #default="s"><el-button class="task-title-link" link @click="$router.push(`/tasks/${s.row.id}`)">{{s.row.title}}</el-button></template></el-table-column>
          <el-table-column label="状态" width="115"><template #default="s"><el-tag :type="statusTagType(s.row.status)">{{statusLabel(s.row.status)}}</el-tag></template></el-table-column>
          <el-table-column label="进度" min-width="230"><template #default="s"><el-progress :percentage="s.row.progress"/></template></el-table-column>
          <el-table-column label="预计耗时" width="120"><template #default="s">{{fmtMinutes(s.row.estimated_minutes)}}</template></el-table-column>
          <el-table-column label="实际耗时" width="120"><template #default="s">{{fmtMinutes(s.row.actual_minutes)}}</template></el-table-column>
          <el-table-column label="更新时间" width="175"><template #default="s">{{fmtDateTime(s.row.updated_at)}}</template></el-table-column>
        </el-table>
      </div>
    </section>
  </div>
</template>
<script setup lang="ts">import { computed,onMounted,ref } from 'vue';import { dashboardApi,tasksApi } from '@/api/tasks';import type { DashboardOverview,Task } from '@/types';import { fmtDateTime,fmtMinutes,statusName,statusTagType } from '@/utils/format';const stats=ref<DashboardOverview>({total:0,pending:0,in_progress:0,done:0,overdue:0});const tasks=ref<Task[]>([]);const metrics=computed(()=>[{label:'总任务',value:stats.value.total},{label:'待开始',value:stats.value.pending},{label:'进行中',value:stats.value.in_progress},{label:'已完成',value:stats.value.done},{label:'逾期',value:stats.value.overdue}]);async function load(){const [s,t]=await Promise.all([dashboardApi.overview(),tasksApi.list({limit:100}).then(x=>x.items)]);stats.value=s;tasks.value=t}
function statusLabel(v:Task['status']){return statusName[v]}
onMounted(load)
</script>
