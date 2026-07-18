<template>
  <div class="page">
    <div class="page-header"><div><h1 class="page-title">U-002/U-003 计划预览、确认与执行</h1><p class="page-subtitle">草案保存在后端；编辑使用版本号，执行使用内容哈希和幂等键。</p></div><el-button @click="load">刷新</el-button></div>
    <el-alert v-if="!planId" type="warning" title="没有计划 ID，请先从新增目标生成计划。" show-icon />
    <template v-else-if="plan">
      <div class="card-grid" style="margin-bottom:16px">
        <div class="metric-card"><span class="muted">计划状态</span><div class="value">{{ plan.status }}</div></div>
        <div class="metric-card"><span class="muted">版本</span><div class="value">v{{ plan.version }}</div></div>
        <div class="metric-card"><span class="muted">任务</span><div class="value">{{ plan.summary.task_count }}</div></div>
        <div class="metric-card"><span class="muted">未处理冲突</span><div class="value">{{ unresolved }}</div></div>
      </div>
      <div class="panel">
        <div class="toolbar"><el-radio-group v-model="view"><el-radio-button value="gantt">甘特图</el-radio-button><el-radio-button value="list">列表</el-radio-button></el-radio-group><el-button :disabled="readonly" @click="save">保存草案</el-button></div>
        <GanttBoard v-if="view==='gantt'" :items="plan.items" :readonly="readonly" @change="replaceItems" @select="editItem" />
        <el-table v-else :data="plan.items" @row-dblclick="editItem">
          <el-table-column prop="title" label="任务" min-width="180" /><el-table-column label="开始" width="170"><template #default="s">{{ fmtDateTime(s.row.planned_start_at) }}</template></el-table-column><el-table-column label="结束" width="170"><template #default="s">{{ fmtDateTime(s.row.planned_end_at) }}</template></el-table-column><el-table-column prop="priority" label="优先级" width="90" /><el-table-column label="依赖"><template #default="s">{{ s.row.dependency_client_item_ids.join('、') || '-' }}</template></el-table-column><el-table-column width="80"><template #default="s"><el-button link @click="editItem(s.row)">编辑</el-button></template></el-table-column>
        </el-table>
      </div>
      <div class="panel"><h3>冲突处理</h3><el-empty v-if="!plan.conflicts.length" description="后端未检测到冲突" /><div v-for="c in plan.conflicts" :key="c.id" class="panel" :class="c.severity==='BLOCKING'?'conflict-blocking':'conflict-warning'">
        <div class="flex between"><strong>{{ c.type }} · {{ c.message }}</strong><el-tag>{{ c.resolution || '未处理' }}</el-tag></div>
        <div class="toolbar" style="margin-top:10px"><el-button v-for="s in c.suggestions" :key="s.reason" type="success" plain @click="applySuggestion(c.id,s)">采纳：{{ s.reason }}</el-button><el-button :disabled="c.type==='DEPENDENCY_CYCLE'" @click="ignoreConflict(c.id)">忽略</el-button></div>
      </div></div>
      <div class="sticky-actions"><el-button @click="reject">放弃计划</el-button><el-button :disabled="readonly" @click="save">保存修改</el-button><el-button type="primary" :disabled="readonly" @click="validatePlan">下一步：后端校验</el-button><el-button v-if="plan.status==='READY'" type="success" @click="confirmVisible=true">确认并执行</el-button></div>
    </template>
    <el-skeleton v-else :rows="8" animated />

    <el-dialog v-model="editVisible" title="编辑计划项" width="560px"><el-form v-if="editing" label-width="100px"><el-form-item label="任务名称"><el-input v-model="editing.title" /></el-form-item><el-form-item label="优先级"><el-select v-model="editing.priority"><el-option value="HIGH" label="高"/><el-option value="MEDIUM" label="中"/><el-option value="LOW" label="低"/></el-select></el-form-item><el-form-item label="开始时间"><el-date-picker v-model="editing.planned_start_at" type="datetime" value-format="YYYY-MM-DDTHH:mm:ssZ" /></el-form-item><el-form-item label="结束时间"><el-date-picker v-model="editing.planned_end_at" type="datetime" value-format="YYYY-MM-DDTHH:mm:ssZ" /></el-form-item><el-form-item label="预计分钟"><el-input-number v-model="editing.estimated_minutes" :min="5" /></el-form-item></el-form><template #footer><el-button @click="editVisible=false">取消</el-button><el-button type="primary" @click="commitEdit">应用</el-button></template></el-dialog>
    <el-dialog v-model="confirmVisible" title="确认执行计划" width="680px"><el-alert type="warning" :closable="false" title="确认后，后端将在同一事务中创建任务、日程占用和提醒；外部通知通过 Outbox 异步发送。"/><el-descriptions v-if="plan" :column="3" border style="margin-top:14px"><el-descriptions-item label="任务">{{plan.summary.task_count}}</el-descriptions-item><el-descriptions-item label="日程">{{plan.summary.schedule_block_count}}</el-descriptions-item><el-descriptions-item label="提醒">{{plan.summary.reminder_count}}</el-descriptions-item></el-descriptions><el-checkbox v-model="ack" style="margin-top:18px">我已确认以上内容无误</el-checkbox><template #footer><el-button @click="confirmVisible=false">返回修改</el-button><el-button type="primary" :disabled="!ack" :loading="executing" @click="execute">确认执行</el-button></template></el-dialog>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import GanttBoard from '@/components/user/GanttBoard.vue'
import { plansApi } from '@/api/plans'
import { useWorkspaceStore } from '@/stores/workspace'
import type { ConflictSuggestion, Plan, PlanItem } from '@/types'
import { fmtDateTime } from '@/utils/format'
const route=useRoute();const router=useRouter();const ws=useWorkspaceStore();const plan=ref<Plan|null>(null);const view=ref('gantt');const editVisible=ref(false);const editing=ref<PlanItem|null>(null);const confirmVisible=ref(false);const ack=ref(false);const executing=ref(false)
const planId=computed(()=>String(route.params.id||ws.activePlanId||''));const readonly=computed(()=>!plan.value||!['DRAFT','FAILED'].includes(plan.value.status));const unresolved=computed(()=>plan.value?.conflicts.filter(c=>!c.resolution).length||0)
async function load(){if(!planId.value)return;plan.value=await plansApi.get(planId.value);ws.activePlanId=planId.value;ws.plan=plan.value}
function replaceItems(items:PlanItem[]){if(plan.value)plan.value={...plan.value,items,modified_by_user:true}}
function editItem(item:PlanItem){editing.value=structuredClone(item);editVisible.value=true}
function commitEdit(){if(!editing.value||!plan.value)return;if(new Date(editing.value.planned_end_at)<=new Date(editing.value.planned_start_at))return ElMessage.error('结束时间必须晚于开始时间');replaceItems(plan.value.items.map(i=>i.client_item_id===editing.value!.client_item_id?editing.value!:i));editVisible.value=false}
function applySuggestion(conflictId:string,s:ConflictSuggestion){if(!plan.value)return;const c=plan.value.conflicts.find(x=>x.id===conflictId);if(!c)return;if(s.start_at&&s.end_at)plan.value.items=plan.value.items.map(i=>i.client_item_id===c.plan_item_id?{...i,planned_start_at:s.start_at!,planned_end_at:s.end_at!}:i);c.resolution='RESCHEDULED';c.ignore_reason=null;plan.value.modified_by_user=true}
async function ignoreConflict(id:string){const c=plan.value?.conflicts.find(x=>x.id===id);if(!c)return;const {value}=await ElMessageBox.prompt('请输入忽略原因','忽略冲突',{inputValidator:v=>!!v.trim()||'原因必填'});c.resolution='IGNORED';c.ignore_reason=value;plan.value!.modified_by_user=true}
function resolutions(){return plan.value!.conflicts.filter(c=>c.resolution).map(c=>({conflict_id:c.id,resolution:c.resolution!,ignore_reason:c.ignore_reason||undefined}))}
async function save(){if(!plan.value)return;plan.value=await plansApi.update(plan.value.id,plan.value.version,{items:plan.value.items,conflict_resolutions:resolutions()});ElMessage.success('草案已保存到后端')}
async function validatePlan(){if(!plan.value)return;await save();const result=await plansApi.validate(plan.value.id,plan.value.version);plan.value={...plan.value,...result};if(plan.value.status==='READY'){ElMessage.success('后端校验通过，计划内容已冻结');confirmVisible.value=true}}
async function execute(){if(!plan.value?.content_hash)return;executing.value=true;try{await plansApi.execute(plan.value.id,plan.value.version,plan.value.content_hash);ElMessage.success('计划执行成功');ws.clearPlan();router.replace('/calendar')}finally{executing.value=false}}
async function reject(){if(!plan.value)return;await ElMessageBox.confirm('确认放弃该计划草案？','放弃计划',{type:'warning'});await plansApi.reject(plan.value.id,'用户主动放弃');ws.clearPlan();router.replace('/goal')}
onMounted(load)
</script>
