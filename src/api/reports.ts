import { idempotencyHeaders, request } from './http'
import type { CursorPage, Report, ReportPeriod } from '@/types'
export const reportsApi = {
  generate:(body:{period:ReportPeriod;start_date:string;end_date:string},key=crypto.randomUUID())=>request<{report_id:string;status:'PENDING'}>({method:'POST',url:'/reports:generate',data:body,headers:idempotencyHeaders(key)}),
  list:(params?:{cursor?:string;limit?:number;period?:ReportPeriod})=>request<CursorPage<Report>>({method:'GET',url:'/reports',params}),
  get:(id:string)=>request<Report>({method:'GET',url:`/reports/${id}`}),
}
