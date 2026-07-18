<template>
  <div class="page">
    <div class="page-header">
      <div><div class="page-eyebrow">U-008 · REVIEW</div><h1 class="page-title">自动复盘</h1><p class="page-subtitle">事实指标由后端计算，AI 只负责生成便于理解的文字总结。</p></div>
    </div>

    <section class="panel">
      <div class="panel-header"><div><h3>生成新报告</h3><p>选择周期和日期范围，提交后可在报告列表查看。</p></div></div>
      <div class="toolbar filter-bar"><el-select v-model="period"><el-option value="WEEKLY" label="周报"/><el-option value="MONTHLY" label="月报"/></el-select><el-date-picker v-model="range" type="daterange" value-format="YYYY-MM-DD" range-separator="至"/><el-button type="primary" @click="generate">生成报告</el-button></div>
    </section>

    <section class="panel">
      <div class="panel-header"><div><h3>报告记录</h3><p>点击任意报告查看事实指标与 AI 总结。</p></div></div>
      <div style="overflow-x:auto"><el-table :data="reports" @row-click="open">
        <el-table-column label="周期" width="100"><template #default="s">{{ periodText(s.row.period) }}</template></el-table-column>
        <el-table-column label="范围" min-width="200"><template #default="s">{{s.row.start_date}} ~ {{s.row.end_date}}</template></el-table-column>
        <el-table-column label="完成率" width="110"><template #default="s">{{(s.row.metrics.completion_rate*100).toFixed(1)}}%</template></el-table-column>
        <el-table-column label="完成任务" width="110"><template #default="s">{{s.row.metrics.completed_count}}</template></el-table-column>
        <el-table-column label="平均实际耗时" width="145"><template #default="s">{{fmtMinutes(s.row.metrics.avg_actual_minutes)}}</template></el-table-column>
        <el-table-column label="生成时间" width="180"><template #default="s">{{fmtDateTime(s.row.created_at)}}</template></el-table-column>
      </el-table></div>
    </section>

    <el-drawer v-model="visible" title="复盘报告" size="55%">
      <template v-if="detail">
        <div class="readonly-banner"><span aria-hidden="true">i</span><div><strong>指标与总结来源不同</strong><div>事实指标由系统计算，文字总结由 AI 生成。</div></div></div>
        <div class="card-grid" style="margin-bottom:16px">
          <div class="metric-card"><span class="metric-label">完成率</span><div class="value">{{(detail.metrics.completion_rate*100).toFixed(1)}}%</div></div>
          <div class="metric-card"><span class="metric-label">完成任务</span><div class="value">{{detail.metrics.completed_count}}</div></div>
          <div class="metric-card" :class="{'is-danger':detail.metrics.overdue_count>0}"><span class="metric-label">逾期任务</span><div class="value">{{detail.metrics.overdue_count}}</div></div>
          <div class="metric-card"><span class="metric-label">平均耗时</span><div class="value">{{fmtMinutes(detail.metrics.avg_actual_minutes)}}</div></div>
        </div>
        <section class="panel"><div class="panel-header"><div><h3>AI 总结</h3><p>{{ periodText(detail.period) }} · {{ detail.start_date }} 至 {{ detail.end_date }}</p></div></div><p style="white-space:pre-wrap;line-height:1.8">{{detail.summary_text||'报告仍在生成'}}</p></section>
      </template>
    </el-drawer>
  </div>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import { reportsApi } from '@/api/reports'
import type { Report, ReportPeriod } from '@/types'
import { fmtDateTime, fmtMinutes } from '@/utils/format'

const period = ref<ReportPeriod>('WEEKLY')
const range = ref<[string,string]>([dayjs().startOf('week').format('YYYY-MM-DD'),dayjs().endOf('week').format('YYYY-MM-DD')])
const reports = ref<Report[]>([])
const detail = ref<Report|null>(null)
const visible = ref(false)

async function load(){ reports.value=(await reportsApi.list({limit:100})).items }
async function generate(){ const result=await reportsApi.generate({period:period.value,start_date:range.value[0],end_date:range.value[1]});ElMessage.success(`报告任务已受理：${result.report_id}`);await load() }
async function open(row:Report){ detail.value=await reportsApi.get(row.id);visible.value=true }
function periodText(value:ReportPeriod){ return value === 'WEEKLY' ? '周报' : '月报' }

onMounted(load)
</script>
