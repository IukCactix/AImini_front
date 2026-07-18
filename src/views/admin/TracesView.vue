<template>
  <div class="page page-wide admin-page">
    <div class="page-header">
      <div><div class="page-eyebrow">A-003 · TRACE ROUTE</div><h1 class="page-title">全链路日志</h1><p class="page-subtitle">查看脱敏 Run 和后端重新编号后的事件，失败信息保持可诊断。</p></div>
      <div class="page-actions"><el-button @click="exportRuns">导出日志</el-button></div>
    </div>

    <section class="panel">
      <div class="panel-header"><div><h3>Run 列表</h3><p>按状态筛选并进入详情查看完整事件序列。</p></div></div>
      <div class="toolbar filter-bar"><el-select v-model="status" clearable placeholder="状态"><el-option value="RUNNING" label="RUNNING"/><el-option value="SUCCEEDED" label="SUCCEEDED"/><el-option value="FAILED" label="FAILED"/></el-select><el-button type="primary" plain @click="load">查询</el-button></div>
      <div style="overflow-x:auto"><el-table :data="runs">
        <el-table-column prop="run_id" label="Run ID" min-width="190" class-name="mono-cell"/>
        <el-table-column prop="user_id" label="用户" min-width="130"/>
        <el-table-column prop="intent" label="意图" min-width="160"/>
        <el-table-column prop="status" label="状态" width="120"/>
        <el-table-column label="开始时间" width="180"><template #default="s">{{fmtDateTime(s.row.started_at)}}</template></el-table-column>
        <el-table-column label="操作" width="90" fixed="right"><template #default="s"><el-button link @click="open(s.row)">查看详情</el-button></template></el-table-column>
      </el-table></div>
    </section>

    <el-drawer v-model="visible" title="Run 详情" size="60%">
      <template v-if="detail">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="Run"><span class="code">{{detail.run_id}}</span></el-descriptions-item>
          <el-descriptions-item label="状态">{{detail.status}}</el-descriptions-item>
          <el-descriptions-item label="意图">{{detail.intent}}</el-descriptions-item>
          <el-descriptions-item label="错误">{{detail.error?.message||'无错误'}}</el-descriptions-item>
        </el-descriptions>
        <div style="margin-top:20px">
          <div v-for="e in detail.events" :key="e.event_id" class="trace-event"><strong>{{e.sequence}} · {{e.event}}</strong><pre>{{JSON.stringify(e.payload,null,2)}}</pre></div>
        </div>
      </template>
    </el-drawer>
  </div>
</template>
<script setup lang="ts">import { onMounted,ref } from 'vue';import { ElMessage } from 'element-plus';import { adminApi } from '@/api/admin';import type { AdminAgentRun,AgentRunDetail,AgentRunStatus } from '@/types';import { fmtDateTime } from '@/utils/format';const status=ref<AgentRunStatus|''>('');const runs=ref<AdminAgentRun[]>([]);const detail=ref<AgentRunDetail|null>(null);const visible=ref(false);async function load(){runs.value=(await adminApi.agentRuns({status:status.value||undefined,limit:100})).items}
async function open(r:AdminAgentRun){detail.value=await adminApi.agentRun(r.run_id);visible.value=true}
async function exportRuns(){const r=await adminApi.exportAgentRuns({start_date:'2026-07-01',end_date:'2026-07-31',actor_id:null});ElMessage.success(`导出任务：${r.export_id}`)}
onMounted(load)
</script>
