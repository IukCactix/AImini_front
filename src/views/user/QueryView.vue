<template>
  <div class="page chat-workspace">
    <div class="page-header">
      <div><div class="page-eyebrow">U-006 · ASK & CONFIRM</div><h1 class="page-title">对话查询</h1><p class="page-subtitle">查询可以直接返回；涉及写操作时，系统只生成待确认提案。</p></div>
      <div class="page-actions"><el-button @click="newSession">新会话</el-button></div>
    </div>

    <section class="panel chat-list" aria-live="polite">
      <div v-for="m in messages" :key="m.id" class="chat-message" :class="m.role">
        <div class="chat-avatar" aria-hidden="true">{{m.role==='user'?'我':'AI'}}</div>
        <div class="chat-bubble" :class="m.role">{{m.content}}</div>
      </div>
      <div v-if="running" class="chat-message assistant"><div class="chat-avatar" aria-hidden="true">AI</div><div class="chat-bubble assistant"><strong v-if="stageMessage" style="display:block;margin-bottom:4px">{{stageMessage}}</strong>{{streamText || '正在处理…'}}</div></div>
      <el-empty v-if="!messages.length&&!running" description="例如：我本周完成了几个任务？或把第一个任务改到下午。" />
    </section>

    <section v-if="proposal" class="panel proposal-card conflict-warning">
      <div class="panel-header">
        <div><div class="flex center gap-8"><strong>待确认操作提案</strong><el-tag type="warning">{{proposal.risk_level}}</el-tag></div><p>{{proposal.type}}</p></div>
      </div>
      <div class="proposal-compare">
        <div class="proposal-side"><span class="proposal-side__label">变更前</span><pre>{{JSON.stringify(proposal.before,null,2)}}</pre></div>
        <div class="proposal-side"><span class="proposal-side__label">变更后</span><pre>{{JSON.stringify(proposal.after,null,2)}}</pre></div>
      </div>
      <div class="toolbar" style="margin-top:14px"><el-button type="primary" @click="executeProposal">确认执行</el-button><el-button @click="rejectProposal">拒绝提案</el-button></div>
    </section>

    <section class="panel chat-composer">
      <el-input v-model="input" type="textarea" :rows="3" maxlength="2000" placeholder="输入查询或任务变更请求" @keydown.ctrl.enter="send"/>
      <div class="composer-footer"><div class="composer-hint"><span class="keycap">Ctrl</span><span>+</span><span class="keycap">Enter</span><span>发送</span></div><div class="flex gap-8"><el-button v-if="running" @click="cancel">取消处理</el-button><el-button type="primary" :loading="running" @click="send">发送消息</el-button></div></div>
    </section>
  </div>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { agentApi, streamAgentMessage } from '@/api/agent'
import { proposalsApi } from '@/api/proposals'
import { createClientId } from '@/utils/client-id'
import type { ActionProposal, ActionProposedPayload, AgentSession, RunFailedPayload } from '@/types'
const session=ref<AgentSession|null>(null);const messages=ref<Array<{id:string;role:'user'|'assistant';content:string}>>([]);const input=ref('');const running=ref(false);const streamText=ref('');const stageMessage=ref('');const runId=ref('');const proposal=ref<ActionProposal|null>(null);let controller:AbortController|null=null
async function ensureSession(){session.value ||= await agentApi.createSession('TASK_ASSISTANT');return session.value}
async function newSession(){session.value=null;messages.value=[];proposal.value=null;streamText.value='';stageMessage.value=''}
async function send(){if(!input.value.trim()||running.value)return;const content=input.value.trim();messages.value.push({id:createClientId(),role:'user',content});input.value='';running.value=true;streamText.value='';stageMessage.value='';controller=new AbortController();const s=await ensureSession();try{await streamAgentMessage(s.id,{message:content,client_message_id:createClientId(),intent_hint:null},{onEvent(name,event){runId.value=event.run_id;if(name==='run.status')stageMessage.value=String((event.payload as any).message||'处理中');else if(name==='text.delta')streamText.value+=String((event.payload as any).delta||'');else if(name==='action.proposed'){const p=event.payload as unknown as ActionProposedPayload;proposalsApi.get(p.proposal_id).then(v=>proposal.value=v)}else if(name==='run.completed'){const final=String((event.payload as any).final_message||streamText.value||'处理完成');messages.value.push({id:createClientId(),role:'assistant',content:final});streamText.value=''}else if(name==='run.failed'){const p=event.payload as unknown as RunFailedPayload;messages.value.push({id:createClientId(),role:'assistant',content:`${p.code}：${p.message}`})}},onError(e){ElMessage.error(e instanceof Error?e.message:'SSE 异常')}},controller.signal)}finally{running.value=false}}
async function cancel(){controller?.abort();if(runId.value)await agentApi.cancelRun(runId.value).catch(()=>undefined);running.value=false}
async function executeProposal(){if(!proposal.value)return;await ElMessageBox.confirm('确认后由后端执行并再次校验目标版本。','确认操作');await proposalsApi.execute(proposal.value.id);ElMessage.success('提案已执行');proposal.value=null}
async function rejectProposal(){if(!proposal.value)return;await proposalsApi.reject(proposal.value.id,'用户拒绝');proposal.value=null}
</script>
