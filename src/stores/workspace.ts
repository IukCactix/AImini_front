import { ref } from 'vue'
import { defineStore } from 'pinia'
import type { AgentSession, IntentParsedPayload, Plan } from '@/types'

export const useWorkspaceStore = defineStore('workspace', () => {
  // 仅保存当前浏览器生命周期中的 UI 上下文；不做任何持久化。
  const activeSession = ref<AgentSession | null>(null)
  const activeRunId = ref('')
  const activePlanId = ref('')
  const lastEventId = ref('')
  const originalText = ref('')
  const intent = ref<IntentParsedPayload | null>(null)
  const plan = ref<Plan | null>(null)

  function clearPlan() {
    activePlanId.value = ''
    plan.value = null
  }
  function reset() {
    activeSession.value = null
    activeRunId.value = ''
    activePlanId.value = ''
    lastEventId.value = ''
    originalText.value = ''
    intent.value = null
    plan.value = null
  }
  return { activeSession, activeRunId, activePlanId, lastEventId, originalText, intent, plan, clearPlan, reset }
})
