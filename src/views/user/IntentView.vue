<template>
  <div class="page">
    <div class="page-header"><div><h1 class="page-title">U-001 自然语言输入与意图识别</h1><p class="page-subtitle">最多 2,000 字；前端仅通过 Java 后端 SSE 获取 AI 结果。</p></div></div>
    <div class="panel">
      <el-input v-model="text" type="textarea" :rows="6" maxlength="2000" show-word-limit placeholder="描述你的目标，AI 帮你拆解安排……" :disabled="running" @keydown.ctrl.enter="send" />
      <div class="flex between center" style="margin-top:12px"><span class="muted">Ctrl + Enter 发送；算法不可用时可转为手工创建任务。</span><div class="flex gap-8"><el-button v-if="running" @click="cancel">取消</el-button><el-button type="primary" :loading="running" :disabled="!text.trim()" @click="send">开始理解</el-button></div></div>
    </div>
    <div v-if="stageMessage || streamText" class="panel"><strong>{{ stageMessage }}</strong><div v-if="streamText" class="stream-text" style="margin-top:10px">{{ streamText }}</div></div>
    <div v-if="intent" class="panel">
      <div class="flex between center"><h3>结构化识别结果</h3><el-tag :type="intent.confidence_level==='LOW'?'danger':intent.confidence_level==='MEDIUM'?'warning':'success'">{{ intent.confidence_level || '未提供置信度' }}</el-tag></div>
      <el-descriptions :column="2" border>
        <el-descriptions-item label="意图">{{ intent.intent }}</el-descriptions-item><el-descriptions-item label="目标">{{ intent.goal || '-' }}</el-descriptions-item>
        <el-descriptions-item label="截止时间">{{ fmtDateTime(intent.deadline_at) }}</el-descriptions-item><el-descriptions-item label="优先级">{{ intent.priority || '-' }}</el-descriptions-item>
        <el-descriptions-item label="预计子任务数">{{ intent.subtask_count ?? '-' }}</el-descriptions-item><el-descriptions-item label="缺失字段">{{ intent.missing_fields?.join('、') || '无' }}</el-descriptions-item>
      </el-descriptions>
    </div>
    <div v-if="questions.length" class="panel">
      <h3>还需要补充</h3><p class="muted">缺少必要字段时必须追问，不能直接创建业务数据。</p>
      <el-button v-for="q in questions" :key="q" style="margin:4px" @click="fillQuestion(q)">{{ q }}</el-button>
    </div>
    <el-alert v-if="errorMessage" type="error" :closable="false" :title="errorMessage" show-icon />
  </div>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { agentApi, streamAgentMessage } from '@/api/agent'
import { useWorkspaceStore } from '@/stores/workspace'
import type { ClarificationPayload, IntentParsedPayload, PlanReadyPayload, RunFailedPayload } from '@/types'
import { fmtDateTime } from '@/utils/format'
const router=useRouter();const ws=useWorkspaceStore();const text=ref(ws.originalText||'');const running=ref(false);const stageMessage=ref('');const streamText=ref('');const intent=ref<IntentParsedPayload|null>(ws.intent);const questions=ref<string[]>([]);const errorMessage=ref('');let controller:AbortController|null=null
async function ensureSession(){if(!ws.activeSession)ws.activeSession=await agentApi.createSession();return ws.activeSession}
async function send(){if(!navigator.onLine)return ElMessage.error('当前离线，请恢复网络后重试');if(!text.value.trim())return;running.value=true;errorMessage.value='';streamText.value='';questions.value=[];stageMessage.value='正在连接后端 Agent 网关…';ws.originalText=text.value;controller=new AbortController()
 try{const session=await ensureSession();await streamAgentMessage(session.id,{message:text.value.trim(),client_message_id:crypto.randomUUID(),intent_hint:'TASK_PLAN'},{onEvent(name,event){ws.lastEventId=event.event_id;ws.activeRunId=event.run_id;if(name==='run.started')stageMessage.value='AI 已开始处理';else if(name==='run.status')stageMessage.value=String((event.payload as any).message||'正在处理');else if(name==='text.delta')streamText.value+=String((event.payload as any).delta||'');else if(name==='intent.parsed'){intent.value=event.payload as unknown as IntentParsedPayload;ws.intent=intent.value}else if(name==='clarification.required'){questions.value=(event.payload as unknown as ClarificationPayload).questions||[];stageMessage.value='需要补充必要信息'}else if(name==='plan.ready'){const p=event.payload as unknown as PlanReadyPayload;ws.activePlanId=p.plan_id;stageMessage.value='计划草案已由后端保存';router.push(`/plan/${p.plan_id}`)}else if(name==='run.failed'){const p=event.payload as unknown as RunFailedPayload;errorMessage.value=`${p.code}：${p.message}`}},onError(e){errorMessage.value=e instanceof Error?e.message:'SSE 连接异常'}},controller.signal,ws.lastEventId||undefined)}catch(e){if(!controller.signal.aborted)errorMessage.value=e instanceof Error?e.message:'请求失败'}finally{running.value=false}}
async function cancel(){controller?.abort();if(ws.activeRunId)await agentApi.cancelRun(ws.activeRunId).catch(()=>undefined);running.value=false}
function fillQuestion(q:string){text.value=`${ws.originalText}\n补充信息：${q} `}
</script>
