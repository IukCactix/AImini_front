import { fetchEventSource } from '@microsoft/fetch-event-source'
import { request, tokenStore } from './http'
import { createClientId } from '@/utils/client-id'
import type { AgentRun, AgentRunEventQuery, AgentRunStatus, AgentScene, AgentSession, AgentSessionQuery, CursorPage, FeedbackRating, IntentType, SseEvent, StoredSseEvent } from '@/types'

export type PublicSseEventName = 'run.started'|'run.status'|'text.delta'|'intent.parsed'|'clarification.required'|'waiting_user'|'plan.ready'|'action.proposed'|'report.ready'|'run.completed'|'run.failed'|'heartbeat'
export interface AgentStreamHandlers { onEvent?: (name: PublicSseEventName, event: SseEvent) => void; onOpen?: (response: Response) => void; onError?: (error: unknown) => void }

const eventAliases: Record<string, PublicSseEventName> = {
  'alg.run.started': 'run.started',
  'alg.stage': 'run.status',
  'alg.text.delta': 'text.delta',
  'alg.intent.parsed': 'intent.parsed',
  'alg.clarify': 'clarification.required',
  'alg.waiting_user': 'waiting_user',
  'alg.plan.ready': 'plan.ready',
  'alg.action.proposed': 'action.proposed',
  'alg.report.ready': 'report.ready',
  'alg.completed': 'run.completed',
  'alg.failed': 'run.failed',
  'alg.heartbeat': 'heartbeat',
}

const base = import.meta.env.VITE_API_BASE_URL || '/api/v1'

export const agentApi = {
  createSession: (scene: AgentScene = 'TASK_ASSISTANT') => request<AgentSession>({ method: 'POST', url: '/agent/sessions', data: { scene } }),
  listSessions: (params?: AgentSessionQuery) => request<CursorPage<AgentSession>>({ method: 'GET', url: '/agent/sessions', params }),
  getSession: (id: string) => request<AgentSession & { recent_run_ids: string[] }>({ method: 'GET', url: `/agent/sessions/${id}` }),
  getRun: (id: string) => request<AgentRun>({ method: 'GET', url: `/agent/runs/${id}` }),
  getRunEvents: (id: string, params?: AgentRunEventQuery) => request<CursorPage<StoredSseEvent>>({ method: 'GET', url: `/agent/runs/${id}/events`, params }),
  cancelRun: (id: string) => request<{ run_id: string; status: AgentRunStatus }>({ method: 'POST', url: `/agent/runs/${id}/cancel` }),
  feedback: (body: { run_id: string; rating: FeedbackRating; comment?: string }) => request<void>({ method: 'POST', url: '/agent/feedback', data: body }),
}

export async function streamAgentMessage(
  sessionId: string,
  body: { message: string; client_message_id: string; intent_hint?: IntentType | null },
  handlers: AgentStreamHandlers,
  signal?: AbortSignal,
  lastEventId?: string,
) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Request-Id': createClientId(),
  }
  const accessToken = tokenStore.access()
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  if (lastEventId) headers['Last-Event-ID'] = lastEventId

  await fetchEventSource(`${base}/agent/sessions/${encodeURIComponent(sessionId)}/messages:stream`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
    openWhenHidden: true,
    async onopen(response) {
      handlers.onOpen?.(response)
      if (!response.ok) throw new Error(`Agent SSE 连接失败：HTTP ${response.status}`)
      if (!response.headers.get('content-type')?.includes('text/event-stream')) throw new Error('后端未返回 text/event-stream')
    },
    onmessage(message) {
      if (!message.data) return
      try {
        const raw = JSON.parse(message.data) as SseEvent & { event?: string; payload?: Record<string, unknown> }
        if (message.event === 'error' || raw.event === 'error') {
          handlers.onError?.(new Error(String(raw.payload?.message || 'AI 流式请求失败')))
          return
        }
        const name = eventAliases[message.event] || eventAliases[raw.event || ''] || message.event || 'text.delta'
        const event = raw.event?.startsWith('alg.')
          ? { ...raw, event_id: raw.event_id || `evt_${raw.run_id}_${raw.sequence}`, event: name }
          : raw
        handlers.onEvent?.(name as PublicSseEventName, event as SseEvent)
      } catch (error) {
        handlers.onError?.(error)
      }
    },
    onerror(error) {
      handlers.onError?.(error)
      throw error
    },
  })
}
