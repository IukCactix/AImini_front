import { idempotencyHeaders, request } from './http'
import { createClientId } from '@/utils/client-id'
import type { CursorPage, Report, ReportGenerateRequest, ReportQuery } from '@/types'
export const reportsApi = {
  generate:(body:ReportGenerateRequest,key=createClientId())=>request<{report_id:string;status:'PENDING'}>({method:'POST',url:'/reports:generate',data:body,headers:idempotencyHeaders(key)}),
  list:(params?:ReportQuery)=>request<CursorPage<Report>>({method:'GET',url:'/reports',params}),
  get:(id:string)=>request<Report>({method:'GET',url:`/reports/${id}`}),
}
