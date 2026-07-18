<template>
  <div class="page">
    <div class="page-header"><div><h1 class="page-title">U-006 对话查询与任务操作</h1><p class="page-subtitle">查询可直接返回；任何写操作只生成待确认提案。</p></div><el-button @click="newSession">新会话</el-button></div>
    <div class="panel chat-list">
      <div v-for="m in messages" :key="m.id" class="chat-bubble" :class="m.role">{{m.content}}</div>
      <div v-if="running" class="chat-bubble assistant">{{streamText || stageMessage || '正在处理…'}}</div>
      <el-empty v-if="!messages.length&&!running" description="例如：我本周完成了几个任务？或把第一个任务改到下午。" />
    </div>
    <div v-if="proposal" class="panel conflict-warning"><div class="flex between center"><div><strong>待确认操作提案</strong><p>{{proposal.type}}</p></div><el-tag type="warning">{{proposal.risk_level}}</el-tag></div><el-descriptions :column="2" border><el-descriptions-item label="变更前"><pre>{{JSON.stringify(proposal.before,null,2)}}</pre></el-descriptions-item><el-descriptions-item label="变更后"><pre>{{JSON.stringify(proposal.after,null,2)}}</pre></el-descriptions-item></el-descriptions><div class="toolbar" style="margin-top:12px"><el-button type="primary" @click="executeProposal">确认执行</el-button><el-button @click="rejectProposal">拒绝</el-button></div></div>
    <div class="panel"><el-input v-model="input" type="textarea" :rows="3" maxlength="2000" placeholder="输入查询或任务变更请求" @keydown.ctrl.enter="send"/><div class="flex between center" style="margin-top:10px"><span class="muted">Ctrl + Enter 发送</span><div><el-button v-if="running" @click="cancel">取消</el-button><el-button type="primary" :loading="running" @click="send">发送</el-button></div></div></div>
  </div>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { agentApi, streamAgentMessage } from '@/api/agent'
import { proposalsApi } from '@/api/proposals'
import type { ActionProposal, ActionProposedPayload, AgentSession, RunFailedPayload } from '@/types'
const session=ref<AgentSession|null>(null);const messages=ref<Array<{id:string;role:'user'|'assistant';content:string}>>([]);const input=ref('');const running=ref(false);const streamText=ref('');const stageMessage=ref('');const runId=ref('');const proposal=ref<ActionProposal|null>(null);let controller:AbortController|null=null
async function ensureSession(){session.value ||= await agentApi.createSession('TASK_ASSISTANT');return session.value}
async function newSession(){session.value=null;messages.value=[];proposal.value=null;streamText.value='';stageMessage.value=''}
async function send(){if(!input.value.trim()||running.value)return;const content=input.value.trim();messages.value.push({id:crypto.randomUUID(),role:'user',content});input.value='';running.value=true;streamText.value='';stageMessage.value='';controller=new AbortController();const s=await ensureSession();try{await streamAgentMessage(s.id,{message:content,client_message_id:crypto.randomUUID(),intent_hint:null},{onEvent(name,event){runId.value=event.run_id;if(name==='run.status')stageMessage.value=String((event.payload as any).message||'处理中');else if(name==='text.delta')streamText.value+=String((event.payload as any).delta||'');else if(name==='action.proposed'){const p=event.payload as unknown as ActionProposedPayload;proposalsApi.get(p.proposal_id).then(v=>proposal.value=v)}else if(name==='run.completed'){const final=String((event.payload as any).final_message||streamText.value||'处理完成');messages.value.push({id:crypto.randomUUID(),role:'assistant',content:final});streamText.value=''}else if(name==='run.failed'){const p=event.payload as unknown as RunFailedPayload;messages.value.push({id:crypto.randomUUID(),role:'assistant',content:`${p.code}：${p.message}`})}},onError(e){ElMessage.error(e instanceof Error?e.message:'SSE 异常')}},controller.signal)}finally{running.value=false}}
async function cancel(){controller?.abort();if(runId.value)await agentApi.cancelRun(runId.value).catch(()=>undefined);running.value=false}
async function executeProposal(){if(!proposal.value)return;await ElMessageBox.confirm('确认后由后端执行并再次校验目标版本。','确认操作');await proposalsApi.execute(proposal.value.id);ElMessage.success('提案已执行');proposal.value=null}
async function rejectProposal(){if(!proposal.value)return;await proposalsApi.reject(proposal.value.id,'用户拒绝');proposal.value=null}
</script>
