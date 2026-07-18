import { fetchEventSource } from '@microsoft/fetch-event-source'
import { request, tokenStore } from './http'
import type { AgentRun, AgentSession, CursorPage, FeedbackRating, SseEvent, StoredSseEvent } from '@/types'
export type PublicSseEventName = 'run.started'|'run.status'|'text.delta'|'intent.parsed'|'clarification.required'|'plan.ready'|'action.proposed'|'report.ready'|'run.completed'|'run.failed'|'heartbeat'
export interface AgentStreamHandlers { onEvent?: (name: PublicSseEventName, event: SseEvent) => void; onOpen?: (response: Response) => void; onError?: (error: unknown) => void }
const base = import.meta.env.VITE_API_BASE_URL || '/api/v1'
export const agentApi = {
  createSession: (scene = 'TASK_ASSISTANT') => request<AgentSession>({ method: 'POST', url: '/agent/sessions', data: { scene } }),
  listSessions: (params?: { cursor?: string; limit?: number }) => request<CursorPage<AgentSession>>({ method: 'GET', url: '/agent/sessions', params }),
  getSession: (id: string) => request<AgentSession & { recent_run_ids: string[] }>({ method: 'GET', url: `/agent/sessions/${id}` }),
  getRun: (id: string) => request<AgentRun>({ method: 'GET', url: `/agent/runs/${id}` }),
  getRunEvents: (id: string, after_event_id?: string) => request<CursorPage<StoredSseEvent>>({ method: 'GET', url: `/agent/runs/${id}/events`, params: { after_event_id } }),
  cancelRun: (id: string) => request<{ run_id: string; status: string }>({ method: 'POST', url: `/agent/runs/${id}/cancel` }),
  feedback: (body: { run_id: string; rating: FeedbackRating; comment?: string }) => request<void>({ method: 'POST', url: '/agent/feedback', data: body }),
}
export async function streamAgentMessage(sessionId: string, body: { message: string; client_message_id: string; intent_hint?: string | null }, handlers: AgentStreamHandlers, signal?: AbortSignal, lastEventId?: string) {
  const headers: Record<string, string> = { 'Content-Type':'application/json', Authorization:`Bearer ${tokenStore.access()}`, 'X-Request-Id':crypto.randomUUID() }
  if (lastEventId) headers['Last-Event-ID'] = lastEventId
  await fetchEventSource(`${base}/agent/sessions/${encodeURIComponent(sessionId)}/messages:stream`, {
    method:'POST', headers, body:JSON.stringify(body), signal, openWhenHidden:true,
    async onopen(response){ handlers.onOpen?.(response); if(!response.ok) throw new Error(`Agent SSE 连接失败：HTTP ${response.status}`); if(!response.headers.get('content-type')?.includes('text/event-stream')) throw new Error('后端未返回 text/event-stream') },
    onmessage(message){ if(!message.data)return; try{ handlers.onEvent?.((message.event||'text.delta') as PublicSseEventName, JSON.parse(message.data) as SseEvent) }catch{/* 忽略非法分片 */} },
    onerror(error){ handlers.onError?.(error); throw error },
  })
}
