<template>
  <div class="dialogue-page">
    <section v-if="showHero" class="dialogue-hero">
      <div class="hero-kicker">FLOWPILOT AI</div>
      <h1 class="hero-title">今天有什么计划？</h1>
      <div class="hero-suggestions" aria-label="建议问题">
        <button type="button" class="hero-chip" @click="applySuggestion('帮我整理今天的任务优先级')">整理今天的任务优先级</button>
        <button type="button" class="hero-chip" @click="applySuggestion('查询本周待完成事项')">查询本周待完成事项</button>
        <button type="button" class="hero-chip" @click="applySuggestion('下周五前完成季度汇报，请生成计划')">生成下周工作计划</button>
      </div>
    </section>

    <section v-if="conversation.length || stageMessage || streamText || completionText" class="chat-thread" aria-label="当前会话">
      <div
        v-for="message in conversation"
        :key="message.id"
        class="chat-row"
        :class="message.role === 'user' ? 'is-user' : 'is-assistant'"
      >
        <template v-if="message.role === 'assistant'">
          <div class="chat-avatar is-assistant">AI</div>
          <div class="chat-bubble is-assistant">{{ message.text }}</div>
        </template>
        <template v-else>
          <div class="chat-bubble is-user">{{ message.text }}</div>
          <div class="chat-avatar is-user">我</div>
        </template>
      </div>

      <div v-if="stageMessage || streamText || completionText" class="chat-row is-assistant is-live" aria-live="polite">
        <div class="chat-avatar is-assistant">AI</div>
        <div class="chat-bubble is-assistant is-live-bubble">
          <div class="bubble-head">
            <span class="bubble-name">FlowPilot</span>
            <el-tag v-if="detectedIntent" size="small" round>{{ intentLabel(detectedIntent) }}</el-tag>
          </div>
          <div v-if="stageMessage" class="bubble-status">{{ stageMessage }}</div>
          <div v-if="streamText || completionText" class="bubble-text">{{ streamText || completionText }}</div>
          <p class="bubble-hint">意图识别、计划生成和最终结果均以后端 SSE 返回为准。</p>
        </div>
      </div>
    </section>

    <section class="composer-area" :class="{ 'is-home': showHero }" aria-label="智能对话输入">
      <div class="composer-card">
        <el-input
          v-model="text"
          class="chat-input"
          type="textarea"
          :autosize="{ minRows: showHero ? 1 : 3, maxRows: 8 }"
          maxlength="2000"
          show-word-limit
          resize="none"
          placeholder="有问题，尽管问。也可以直接说：帮我安排今天的工作 / 查询本周任务 / 生成复盘"
          :disabled="running"
          @keydown.ctrl.enter="send"
        />
        <div class="composer-footer">
          <div class="composer-hint">
            <span class="keycap">Ctrl</span>
            <span>+</span>
            <span class="keycap">Enter</span>
            <span>发送</span>
          </div>
          <div class="composer-actions">
            <el-button v-if="running" @click="cancel">取消</el-button>
            <el-button type="primary" :loading="running" :disabled="!text.trim()" round @click="send">
              {{ running ? '处理中' : '发送' }}
            </el-button>
          </div>
        </div>
      </div>
    </section>

    <section v-if="questions.length" class="panel followup-panel">
      <div class="panel-header">
        <div>
          <h3>还需要补充一些信息</h3>
          <p>点击下面的问题可快速填入当前输入框。</p>
        </div>
        <el-tag type="warning" round>待补充</el-tag>
      </div>
      <div class="suggestion-list">
        <el-button v-for="question in questions" :key="question" plain round @click="fillQuestion(question)">
          {{ question }}
        </el-button>
      </div>
    </section>

    <section v-if="proposal" class="panel proposal-card conflict-warning">
      <div class="panel-header">
        <div>
          <div class="flex center gap-8">
            <strong>待确认任务变更</strong>
            <el-tag type="warning">{{ proposal.risk_level }}</el-tag>
          </div>
          <p>{{ proposal.type }}</p>
        </div>
      </div>
      <div class="proposal-compare">
        <div class="proposal-side">
          <span class="proposal-side__label">变更前</span>
          <pre>{{ JSON.stringify(proposal.before, null, 2) }}</pre>
        </div>
        <div class="proposal-side">
          <span class="proposal-side__label">变更后</span>
          <pre>{{ JSON.stringify(proposal.after, null, 2) }}</pre>
        </div>
      </div>
      <div class="toolbar" style="margin-top:14px">
        <el-button type="primary" @click="executeProposal">确认执行</el-button>
        <el-button @click="rejectProposal">拒绝提案</el-button>
      </div>
    </section>

    <el-alert v-if="errorMessage" type="error" :closable="false" :title="errorMessage" show-icon />

    <el-dialog
      v-model="planVisible"
      title="编辑 AI 计划草案"
      width="min(1100px, calc(100vw - 32px))"
      class="plan-draft-dialog"
      :close-on-click-modal="false"
    >
      <template v-if="planDraft">
        <el-alert type="info" :closable="false" title="这里只编辑后端已经生成的计划草案。确认后先保存编辑结果，再进入计划预览与确认。" />

        <div class="draft-summary-grid">
          <div class="draft-summary"><span>计划时间</span><strong>{{ draftTimeRange }}</strong></div>
          <div class="draft-summary"><span>子任务数量</span><strong>{{ planDraft.items.length }}</strong></div>
          <div class="draft-summary"><span>整体优先级</span><strong>{{ draftPriority }}</strong></div>
          <div class="draft-summary" :class="{ 'has-conflict': unresolvedDraftConflicts > 0 }"><span>待处理冲突</span><strong>{{ unresolvedDraftConflicts }}</strong></div>
        </div>

        <section class="draft-section">
          <div class="draft-section__head"><div><h3>子任务编排</h3><p>名称、优先级、时间和预计耗时均可直接修改。</p></div></div>
          <div v-if="planDraft.items.length" class="draft-task-list">
            <article v-for="(item, index) in planDraft.items" :key="item.client_item_id" class="draft-task-card">
              <div class="draft-task-index">{{ String(index + 1).padStart(2, '0') }}</div>
              <div class="draft-task-fields">
                <el-form label-position="top">
                  <div class="draft-form-grid">
                    <el-form-item label="子任务名称" class="draft-field-title"><el-input v-model="item.title" /></el-form-item>
                    <el-form-item label="优先级"><el-select v-model="item.priority"><el-option value="HIGH" label="高"/><el-option value="MEDIUM" label="中"/><el-option value="LOW" label="低"/></el-select></el-form-item>
                    <el-form-item label="开始时间"><el-date-picker v-model="item.planned_start_at" type="datetime" value-format="YYYY-MM-DDTHH:mm:ssZ" /></el-form-item>
                    <el-form-item label="结束时间"><el-date-picker v-model="item.planned_end_at" type="datetime" value-format="YYYY-MM-DDTHH:mm:ssZ" /></el-form-item>
                    <el-form-item label="预计分钟"><el-input-number v-model="item.estimated_minutes" :min="5" :step="5" /></el-form-item>
                  </div>
                </el-form>
              </div>
              <el-button link type="danger" @click="removeDraftItem(item.client_item_id)">删除此项</el-button>
            </article>
          </div>
          <el-empty v-else description="计划中已没有可编排的子任务" />
        </section>

        <section class="draft-section">
          <div class="draft-section__head"><div><h3>冲突项</h3><p>采纳会应用后端建议；拒绝会删除对应子任务，不再编排该项。</p></div><el-tag :type="unresolvedDraftConflicts ? 'warning' : 'success'">{{ unresolvedDraftConflicts ? `待处理 ${unresolvedDraftConflicts} 项` : '已处理' }}</el-tag></div>
          <el-empty v-if="!planDraft.conflicts.length" description="当前草案没有冲突" />
          <article v-for="conflict in planDraft.conflicts" :key="conflict.id" class="draft-conflict" :class="conflict.severity === 'BLOCKING' ? 'is-blocking' : 'is-warning'">
            <div class="draft-conflict__content">
              <div class="flex center gap-8"><el-tag :type="conflict.severity==='BLOCKING'?'danger':'warning'">{{ conflict.severity==='BLOCKING'?'必须处理':'建议处理' }}</el-tag><strong>{{ conflict.message }}</strong></div>
              <p>{{ conflict.suggestions[0]?.reason || '后端未提供可采纳建议' }}</p>
              <small>关联子任务：{{ draftItemTitle(conflict.plan_item_id) }}</small>
            </div>
            <div class="draft-conflict__actions">
              <el-tag v-if="conflict.resolution" type="success">已采纳</el-tag>
              <template v-else>
                <el-button type="success" plain :disabled="!conflict.suggestions.length" @click="acceptDraftConflict(conflict)">采纳建议</el-button>
                <el-button type="danger" plain @click="rejectDraftConflict(conflict)">拒绝并删除此项</el-button>
              </template>
            </div>
          </article>
        </section>
      </template>
      <el-skeleton v-else :rows="8" animated />
      <template #footer>
        <el-button @click="planVisible=false">稍后处理</el-button>
        <el-button type="primary" :loading="planSaving" :disabled="!planDraft?.items.length || unresolvedDraftConflicts > 0" @click="confirmDraft">保存并进入计划确认</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { agentApi, streamAgentMessage } from '@/api/agent'
import { plansApi } from '@/api/plans'
import { proposalsApi } from '@/api/proposals'
import { useWorkspaceStore } from '@/stores/workspace'
import type { ActionProposal, ActionProposedPayload, ClarificationPayload, IntentParsedPayload, IntentType, Plan, PlanConflict, PlanReadyPayload, RunFailedPayload, SseEvent } from '@/types'
import { fmtDateTime, priorityText } from '@/utils/format'
import { createClientId } from '@/utils/client-id'

interface ConversationMessage { id:string; role:'user'|'assistant'; text:string }

const router = useRouter()
const ws = useWorkspaceStore()
const text = ref(ws.originalText || '')
const running = ref(false)
const stageMessage = ref('')
const streamText = ref('')
const completionText = ref('')
const detectedIntent = ref<IntentType | null>(null)
const intent = ref<IntentParsedPayload | null>(ws.intent)
const questions = ref<string[]>([])
const errorMessage = ref('')
const conversation = ref<ConversationMessage[]>([])
const planVisible = ref(false)
const planDraft = ref<Plan | null>(null)
const planSaving = ref(false)
const proposal = ref<ActionProposal | null>(null)
let controller:AbortController | null = null

const unresolvedDraftConflicts = computed(() => planDraft.value?.conflicts.filter(conflict => !conflict.resolution).length || 0)
const draftTimeRange = computed(() => {
  const items = planDraft.value?.items || []
  if (!items.length) return '未设置'
  const starts = items.map(item => Date.parse(item.planned_start_at)).filter(Number.isFinite)
  const ends = items.map(item => Date.parse(item.planned_end_at)).filter(Number.isFinite)
  if (!starts.length || !ends.length) return '未设置'
  return `${fmtDateTime(new Date(Math.min(...starts)).toISOString())} 至 ${fmtDateTime(new Date(Math.max(...ends)).toISOString())}`
})
const draftPriority = computed(() => {
  const priorities = (planDraft.value?.items.map(item => String(item.priority)) || [])
  if (priorities.includes('HIGH')) return priorityText('HIGH')
  if (priorities.includes('MEDIUM') || priorities.includes('MID')) return priorityText('MID')
  if (priorities.includes('LOW')) return priorityText('LOW')
  return '未设置'
})
const showHero = computed(() => !conversation.value.length && !running.value && !stageMessage.value && !streamText.value && !completionText.value && !questions.value.length && !proposal.value && !errorMessage.value)

async function ensureSession() {
  if (!ws.activeSession) ws.activeSession = await agentApi.createSession()
  return ws.activeSession
}

async function send() {
  if (!navigator.onLine) return ElMessage.error('当前离线，请恢复网络后重试')
  const message = text.value.trim()
  if (!message) return
  running.value = true
  errorMessage.value = ''
  streamText.value = ''
  completionText.value = ''
  questions.value = []
  detectedIntent.value = null
  intent.value = null
  stageMessage.value = '正在连接后端 Agent 网关…'
  ws.originalText = message
  conversation.value.push({ id:createClientId(), role:'user', text:message })
  text.value = ''
  const activeController = new AbortController()
  controller = activeController

  try {
    const session = await ensureSession()
    await streamAgentMessage(
      session.id,
      { message, client_message_id:createClientId() },
      {
        onEvent(name, event) {
          ws.lastEventId = event.event_id
          ws.activeRunId = event.run_id
          const hint = readIntentHint(event)
          if (hint) detectedIntent.value = hint

          if (name === 'run.started') stageMessage.value = 'AI 已开始处理'
          else if (name === 'run.status') stageMessage.value = String((event.payload as any).message || '正在处理')
          else if (name === 'text.delta') streamText.value += String((event.payload as any).delta || '')
          else if (name === 'intent.parsed') handleIntentParsed(event.payload as unknown as IntentParsedPayload, hint)
          else if (name === 'clarification.required') {
            questions.value = (event.payload as unknown as ClarificationPayload).questions || []
            stageMessage.value = '需要补充必要信息'
          } else if (name === 'waiting_user') {
            stageMessage.value = '等待你的回复'
          } else if (name === 'plan.ready') void openPlanDraft(event.payload as unknown as PlanReadyPayload)
          else if (name === 'action.proposed') void openProposal(event.payload as unknown as ActionProposedPayload)
          else if (name === 'report.ready') void router.push('/reports')
          else if (name === 'run.completed') completionText.value = String((event.payload as any).final_message || '')
          else if (name === 'run.failed') {
            const payload = event.payload as unknown as RunFailedPayload
            errorMessage.value = `${payload.code}：${payload.message}`
          }
        },
        onError(error) { errorMessage.value = error instanceof Error ? error.message : 'SSE 连接异常' },
      },
      activeController.signal,
      ws.lastEventId || undefined,
    )
  } catch (error) {
    if (!activeController.signal.aborted) errorMessage.value = error instanceof Error ? error.message : '请求失败'
  } finally {
    const reply = streamText.value.trim() || completionText.value.trim()
    if (reply && detectedIntent.value !== 'TASK_PLAN' && detectedIntent.value !== 'REVIEW') conversation.value.push({ id:createClientId(), role:'assistant', text:reply })
    running.value = false
  }
}

function handleIntentParsed(payload:IntentParsedPayload, hint:IntentType | null) {
  intent.value = payload
  ws.intent = payload
  const actual = hint || payload.intent
  detectedIntent.value = actual
  if (actual === 'TASK_PLAN') stageMessage.value = '正在生成可编辑的计划草案'
  else if (actual === 'REVIEW') {
    stageMessage.value = '正在进入自动复盘'
    void router.push('/reports')
  } else stageMessage.value = `${intentLabel(actual)} · 继续在当前会话处理`
}

function readIntentHint(event:SseEvent):IntentType | null {
  const candidate = event.intent_hint ?? (event.payload as any)?.intent_hint ?? (event.payload as any)?.intent
  return isIntentType(candidate) ? candidate : null
}
function isIntentType(value:unknown):value is IntentType { return ['TASK_PLAN','QUERY','TASK_CHANGE','REVIEW','CHAT'].includes(String(value)) }
function intentLabel(value:IntentType) {
  return ({ TASK_PLAN:'任务规划', QUERY:'信息查询', TASK_CHANGE:'任务变更', REVIEW:'自动复盘', CHAT:'普通对话' } as const)[value]
}

function applySuggestion(value:string) {
  text.value = value
}

async function openProposal(payload:ActionProposedPayload) {
  stageMessage.value = payload.summary || '已生成变更提案，请确认或拒绝'
  proposal.value = await proposalsApi.get(payload.proposal_id)
}
async function executeProposal() {
  if (!proposal.value) return
  await ElMessageBox.confirm('确认后由后端执行，并再次校验目标任务版本。', '确认任务变更')
  await proposalsApi.execute(proposal.value.id)
  conversation.value.push({ id:createClientId(), role:'assistant', text:'任务变更提案已执行。' })
  proposal.value = null
}
async function rejectProposal() {
  if (!proposal.value) return
  await proposalsApi.reject(proposal.value.id, '用户拒绝')
  conversation.value.push({ id:createClientId(), role:'assistant', text:'已拒绝本次任务变更提案。' })
  proposal.value = null
}

async function openPlanDraft(payload:PlanReadyPayload) {
  if ((detectedIntent.value || intent.value?.intent) !== 'TASK_PLAN') return
  ws.activePlanId = payload.plan_id || ''
  stageMessage.value = '计划草案已生成，请先编辑并处理冲突'
  try {
    if (payload.plan_id) {
      planDraft.value = await plansApi.get(payload.plan_id)
    } else if (payload.items?.length) {
      planDraft.value = {
        id: `draft_${createClientId()}`,
        status: 'DRAFT',
        version: payload.version || 1,
        content_hash: null,
        original_text: ws.originalText,
        modified_by_user: false,
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        items: payload.items,
        conflicts: payload.conflicts || [],
        summary: payload.summary,
      }
    } else {
      throw new Error('AI 返回的计划缺少 plan_id 和 items')
    }
    ws.plan = planDraft.value
    planVisible.value = true
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '计划草案加载失败'
  }
}
function draftItemTitle(clientItemId:string) { return planDraft.value?.items.find(item => item.client_item_id === clientItemId)?.title || '该任务已删除' }
function removeDraftItem(clientItemId:string) {
  if (!planDraft.value) return
  planDraft.value.items = planDraft.value.items.filter(item => item.client_item_id !== clientItemId)
  planDraft.value.conflicts = planDraft.value.conflicts.filter(conflict => conflict.plan_item_id !== clientItemId)
  refreshDraftSummary()
}
function acceptDraftConflict(conflict:PlanConflict) {
  if (!planDraft.value) return
  const suggestion = conflict.suggestions[0]
  if (!suggestion) return ElMessage.warning('后端未提供可采纳建议')
  if (suggestion.start_at && suggestion.end_at) {
    planDraft.value.items = planDraft.value.items.map(item => item.client_item_id === conflict.plan_item_id ? { ...item, planned_start_at:suggestion.start_at!, planned_end_at:suggestion.end_at! } : item)
  }
  conflict.resolution = 'RESCHEDULED'
  conflict.ignore_reason = null
  ElMessage.success('已采纳冲突处理建议')
}
async function rejectDraftConflict(conflict:PlanConflict) {
  await ElMessageBox.confirm(`拒绝后将删除子任务“${draftItemTitle(conflict.plan_item_id)}”，该项不会进入后续编排。`, '拒绝冲突项', { type:'warning', confirmButtonText:'拒绝并删除' })
  removeDraftItem(conflict.plan_item_id)
  ElMessage.success('已删除该冲突项')
}
function refreshDraftSummary() {
  if (!planDraft.value) return
  planDraft.value.summary = {
    task_count:planDraft.value.items.length,
    schedule_block_count:planDraft.value.items.length,
    reminder_count:planDraft.value.items.reduce((total, item) => total + (item.reminders?.length || 0), 0),
  }
}
function validateDraft() {
  if (!planDraft.value?.items.length) return '至少保留一个子任务'
  for (const item of planDraft.value.items) {
    if (!item.title.trim()) return '子任务名称不能为空'
    if (!item.planned_start_at || !item.planned_end_at || Date.parse(item.planned_end_at) <= Date.parse(item.planned_start_at)) return `“${item.title}”的结束时间必须晚于开始时间`
  }
  if (unresolvedDraftConflicts.value) return '请先采纳或拒绝全部冲突项'
  return ''
}
async function confirmDraft() {
  if (!planDraft.value) return
  const validation = validateDraft()
  if (validation) return ElMessage.warning(validation)
  planSaving.value = true
  try {
    refreshDraftSummary()
    const conflictResolutions = planDraft.value.conflicts.filter(conflict => conflict.resolution).map(conflict => ({ conflict_id:conflict.id, resolution:conflict.resolution!, ignore_reason:conflict.ignore_reason || undefined }))
    const saved = await plansApi.update(planDraft.value.id, planDraft.value.version, { items:planDraft.value.items, conflict_resolutions:conflictResolutions })
    ws.plan = saved
    ws.activePlanId = saved.id
    planVisible.value = false
    await router.push(`/plan/${saved.id}`)
  } finally {
    planSaving.value = false
  }
}

async function cancel() {
  controller?.abort()
  if (ws.activeRunId) await agentApi.cancelRun(ws.activeRunId).catch(() => undefined)
  running.value = false
}
function fillQuestion(question:string) { text.value = `补充信息：${question} ` }
</script>

<style scoped>
.dialogue-page{padding:28px 32px 40px;display:flex;flex-direction:column;gap:22px;min-height:calc(100vh - var(--fp-header-height));background:radial-gradient(circle at top,#fbfcff 0,#f6f7fb 45%,#f5f6fa 100%)}
.dialogue-hero{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;min-height:32vh;padding-top:6vh;text-align:center}
.hero-kicker{color:#98a1b4;font-family:var(--fp-font-mono);font-size:12px;font-weight:700;letter-spacing:.18em}.hero-title{margin:0;color:#1f2432;font-size:48px;line-height:1.08;font-weight:700;letter-spacing:-.04em}.hero-subtitle{max-width:760px;margin:0;color:#757e91;font-size:17px;line-height:1.7}.hero-suggestions{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;max-width:860px}.hero-chip{padding:10px 16px;border:1px solid #e4e8f1;border-radius:999px;background:rgba(255,255,255,.92);color:#535d71;font-size:14px;cursor:pointer;transition:all .2s ease;box-shadow:0 4px 14px rgba(34,48,84,.04)}.hero-chip:hover{transform:translateY(-1px);border-color:#cfd8f8;background:#fff;color:#3f4bb8}
.chat-thread,.composer-area,.followup-panel,.proposal-card{width:min(980px,100%);margin:0 auto}.chat-thread{display:flex;flex-direction:column;gap:18px}.chat-row{display:flex;align-items:flex-end;gap:12px}.chat-row.is-user{justify-content:flex-end}.chat-row.is-assistant{justify-content:flex-start}.chat-avatar{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;flex:0 0 auto;font-size:13px;font-weight:800;box-shadow:0 10px 24px rgba(31,43,77,.08)}.chat-avatar.is-assistant{background:linear-gradient(145deg,#5e62ea,#7d78f2);color:#fff}.chat-avatar.is-user{background:linear-gradient(145deg,#ffa55b,#ed7d73);color:#fff}.chat-bubble{max-width:min(720px,calc(100% - 60px));padding:14px 16px;border-radius:20px;border:1px solid #e7eaf2;background:#fff;color:#283042;font-size:15px;line-height:1.75;white-space:pre-wrap;box-shadow:0 12px 32px rgba(31,43,77,.05)}.chat-bubble.is-user{background:linear-gradient(180deg,#f8faff 0,#f3f6ff 100%);border-color:#dce3fb}.chat-bubble.is-assistant{background:#fff}.is-live-bubble{min-width:min(620px,100%)}.bubble-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px}.bubble-name{color:#5b6374;font-size:12px;font-weight:700}.bubble-status{color:#222b3d;font-size:16px;font-weight:700;line-height:1.55}.bubble-text{margin-top:8px;color:#2f3647;font-size:15px;line-height:1.8}.bubble-hint{margin:10px 0 0;color:#8d96a8;font-size:12px;line-height:1.65}
.composer-area.is-home{margin-top:-2px}.composer-card{border:1px solid #e4e8f1;border-radius:24px;background:rgba(255,255,255,.97);box-shadow:0 18px 45px rgba(34,48,84,.08);backdrop-filter:blur(18px);padding:8px 8px 10px}.chat-input :deep(.el-textarea__inner){padding:14px 16px 8px;border:0;box-shadow:none!important;background:transparent;color:#1f2432;font-size:16px;line-height:1.7;min-height:72px}.chat-input :deep(.el-input__count){right:14px;bottom:6px;background:transparent;color:#9aa2b1}.composer-footer{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:6px 10px 2px}.composer-hint{display:flex;align-items:center;gap:6px;color:#8f98ab;font-size:12px}.keycap{display:inline-flex;align-items:center;justify-content:center;min-width:28px;height:26px;padding:0 8px;border:1px solid #dde2eb;border-radius:8px;background:#fff;color:#60697b;font-family:var(--fp-font-mono);font-size:12px}.composer-actions{display:flex;align-items:center;gap:10px}
.suggestion-list{display:flex;flex-wrap:wrap;gap:10px}.panel :deep(.el-button.is-round){padding-inline:14px}
.draft-summary-grid{display:grid;grid-template-columns:2fr repeat(3,1fr);gap:10px;margin:16px 0}.draft-summary{min-width:0;padding:13px 14px;border:1px solid var(--fp-color-border);border-radius:10px;background:var(--fp-color-surface-subtle)}.draft-summary span,.draft-summary strong{display:block}.draft-summary span{color:var(--fp-color-text-muted);font-size:11px}.draft-summary strong{margin-top:4px;color:var(--fp-color-text-strong);font-size:14px}.draft-summary.has-conflict{border-color:#f7c96b;background:#fff8e7}.draft-section{margin-top:18px;padding-top:18px;border-top:1px solid var(--fp-color-border)}.draft-section__head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;margin-bottom:12px}.draft-section__head h3{margin:0;color:var(--fp-color-text-strong)}.draft-section__head p{margin:3px 0 0;color:var(--fp-color-text-muted);font-size:12px}.draft-task-list{display:flex;flex-direction:column;gap:10px}.draft-task-card{display:grid;grid-template-columns:34px minmax(0,1fr) auto;gap:12px;align-items:start;padding:14px;border:1px solid var(--fp-color-border);border-radius:10px;background:#fff}.draft-task-index{display:grid;place-items:center;width:30px;height:30px;border-radius:8px;color:var(--fp-color-brand-700);background:var(--fp-color-brand-100);font-family:var(--fp-font-mono);font-size:11px;font-weight:700}.draft-form-grid{display:grid;grid-template-columns:minmax(220px,2fr) 120px minmax(190px,1fr) minmax(190px,1fr) 130px;gap:10px}.draft-form-grid :deep(.el-form-item){margin-bottom:0}.draft-form-grid :deep(.el-date-editor),.draft-form-grid :deep(.el-select),.draft-form-grid :deep(.el-input-number){width:100%}.draft-conflict{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:10px;padding:14px;border:1px solid var(--fp-color-border);border-left-width:4px;border-radius:10px;background:#fff}.draft-conflict.is-blocking{border-left-color:var(--fp-color-danger-600);background:#fffafa}.draft-conflict.is-warning{border-left-color:#d98200;background:#fffdf8}.draft-conflict__content p{margin:8px 0 3px;color:var(--fp-color-text)}.draft-conflict__content small{color:var(--fp-color-text-muted)}.draft-conflict__actions{display:flex;align-items:center;gap:8px;flex:0 0 auto}
@media(max-width:1100px){.hero-title{font-size:42px}.draft-summary-grid{grid-template-columns:repeat(2,1fr)}.draft-form-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.draft-field-title{grid-column:1/-1}}
@media(max-width:767px){.dialogue-page{padding:20px 14px 28px;gap:18px}.dialogue-hero{min-height:28vh;padding-top:32px}.hero-title{font-size:32px}.hero-subtitle{font-size:15px}.hero-suggestions{gap:8px}.hero-chip{width:100%;text-align:left}.chat-thread{gap:14px}.chat-row{gap:10px}.chat-avatar{width:36px;height:36px;border-radius:12px}.chat-bubble{max-width:calc(100% - 46px);padding:12px 14px;border-radius:16px;font-size:14px}.bubble-status{font-size:15px}.bubble-text{font-size:14px}.composer-card{border-radius:20px;padding:6px 6px 8px}.chat-input :deep(.el-textarea__inner){padding:12px 12px 6px;font-size:15px;min-height:64px}.composer-footer{flex-direction:column;align-items:flex-start;padding:6px 8px 2px}.composer-actions{width:100%;justify-content:flex-end}.draft-summary-grid{grid-template-columns:1fr}.draft-task-card{grid-template-columns:30px minmax(0,1fr)}.draft-task-card>.el-button{grid-column:2;justify-self:start}.draft-form-grid{grid-template-columns:1fr}.draft-conflict{align-items:flex-start;flex-direction:column}.draft-conflict__actions{width:100%;flex-wrap:wrap}}
</style>
