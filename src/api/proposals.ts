import { idempotencyHeaders, request } from './http'
import type { ActionProposal } from '@/types'
export const proposalsApi = {
  get:(id:string)=>request<ActionProposal>({method:'GET',url:`/action-proposals/${id}`}),
  execute:(id:string,key=crypto.randomUUID())=>request<{proposal_id:string;status:'EXECUTED';target_id:string;target_version:number}>({method:'POST',url:`/action-proposals/${id}:execute`,headers:idempotencyHeaders(key)}),
  reject:(id:string,reason?:string)=>request<{proposal_id:string;status:'REJECTED'}>({method:'POST',url:`/action-proposals/${id}:reject`,data:{reason}}),
}
