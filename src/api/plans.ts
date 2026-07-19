import { idempotencyHeaders, request, versionHeaders } from './http'
import { createClientId } from '@/utils/client-id'
import type { Plan, PlanExecutionResult, PlanUpdateRequest, PlanValidationResult } from '@/types'
export const plansApi = {
  get:(id:string)=>request<Plan>({method:'GET',url:`/plans/${id}`}),
  update:(id:string,version:number,body:PlanUpdateRequest)=>request<Plan>({method:'PATCH',url:`/plans/${id}`,headers:versionHeaders(version),data:body}),
  validate:(id:string,version:number)=>request<PlanValidationResult>({method:'POST',url:`/plans/${id}:validate`,headers:versionHeaders(version)}),
  execute:(id:string,version:number,content_hash:string,key=createClientId())=>request<PlanExecutionResult>({method:'POST',url:`/plans/${id}:execute`,headers:{...versionHeaders(version),...idempotencyHeaders(key)},data:{content_hash,acknowledged:true}}),
  reject:(id:string,reason?:string)=>request<{plan_id:string;status:'REJECTED'}>({method:'POST',url:`/plans/${id}:reject`,data:reason?{reason}:{}}),
}
