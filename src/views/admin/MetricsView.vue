<template>
  <div class="page page-wide admin-page">
    <div class="page-header">
      <div><div class="page-eyebrow">A-005 · OUTCOME</div><h1 class="page-title">效果评估</h1><p class="page-subtitle">结合样本量查看任务完成率、计划采纳率和 Agent 响应表现。</p></div>
      <div class="page-actions"><el-button @click="load">刷新指标</el-button></div>
    </div>

    <div v-if="summary" class="card-grid" style="margin-bottom:16px">
      <div class="metric-card"><span class="metric-label">任务完成率</span><div class="value">{{pct(summary.task_completion_rate)}}</div><div class="metric-note">基于当前统计样本</div></div>
      <div class="metric-card"><span class="metric-label">计划采纳率</span><div class="value">{{pct(summary.avg_plan_accept_rate)}}</div><div class="metric-note">用户确认执行比例</div></div>
      <div class="metric-card"><span class="metric-label">首字节延迟</span><div class="value">{{summary.avg_first_byte_ms}} ms</div><div class="metric-note">Agent 首次流式响应</div></div>
      <div class="metric-card"><span class="metric-label">样本量</span><div class="value">{{summary.sample_size}}</div><div class="metric-note">解释指标时不可忽略</div></div>
    </div>

    <section class="panel">
      <div class="panel-header"><div><h3>指标趋势</h3><p>弱化装饰，突出真实波动和 tooltip 数据。</p></div><el-select v-model="metric" @change="loadTrend"><el-option value="task_completion_rate" label="任务完成率"/><el-option value="avg_plan_accept_rate" label="计划采纳率"/><el-option value="avg_first_byte_ms" label="首字节延迟"/></el-select></div>
      <EChart :option="chartOption" height="330px"/>
    </section>

    <section class="panel">
      <div class="panel-header"><div><h3>人工修正明细</h3><p>用于识别用户对 Agent 提案进行人工调整的实际情况。</p></div></div>
      <div style="overflow-x:auto"><el-table :data="interventions"><el-table-column prop="run_id" label="Run ID" min-width="180" class-name="mono-cell"/><el-table-column prop="proposal_id" label="提案 ID" min-width="180" class-name="mono-cell"/><el-table-column prop="intervention_type" label="类型" min-width="150"/><el-table-column label="时间" width="180"><template #default="s">{{fmtDateTime(s.row.created_at)}}</template></el-table-column></el-table></div>
    </section>
  </div>
</template>
<script setup lang="ts">import { computed,onMounted,ref } from 'vue';import type { EChartsOption } from 'echarts';import EChart from '@/components/common/EChart.vue';import { adminApi } from '@/api/admin';import type { InterventionRecord,MetricsSummary,MetricsTrendPoint } from '@/types';import { fmtDateTime } from '@/utils/format';const summary=ref<MetricsSummary|null>(null);const metric=ref('task_completion_rate');const points=ref<MetricsTrendPoint[]>([]);const interventions=ref<InterventionRecord[]>([]);const chartOption=computed<EChartsOption>(()=>({tooltip:{trigger:'axis'},xAxis:{type:'category',data:points.value.map(x=>x.date)},yAxis:{type:'value'},series:[{type:'line',smooth:true,data:points.value.map(x=>x.value)}]}));function pct(v:number){return `${(v*100).toFixed(1)}%`}
async function loadTrend(){points.value=(await adminApi.metricsTrends(metric.value)).points}
async function load(){const [s,i]=await Promise.all([adminApi.metricsSummary(),adminApi.interventions({limit:100}).then(x=>x.items)]);summary.value=s;interventions.value=i;await loadTrend()}
onMounted(load)
</script>
