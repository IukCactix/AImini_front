import { idempotencyHeaders, request } from './http'
import type { ActionProposal, ProposalExecutionResult, ProposalRejectResult } from '@/types'
export const proposalsApi = {
  get:(id:string)=>request<ActionProposal>({method:'GET',url:`/action-proposals/${id}`}),
  execute:(id:string,key=crypto.randomUUID())=>request<ProposalExecutionResult>({method:'POST',url:`/action-proposals/${id}:execute`,headers:idempotencyHeaders(key)}),
  reject:(id:string,reason?:string)=>request<ProposalRejectResult>({method:'POST',url:`/action-proposals/${id}:reject`,data:reason?{reason}:{}}),
}
