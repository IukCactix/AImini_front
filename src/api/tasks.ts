import { idempotencyHeaders, request, versionHeaders } from './http'
import { createClientId } from '@/utils/client-id'
import type { ActivityLog, BatchCommandResult, CalendarData, CalendarView, CursorPage, CursorQuery, DashboardOverview, Task, TaskCalendarUpdateRequest, TaskCreateRequest, TaskPostponeRequest, TaskProgressRequest, TaskQuery, TaskScheduleRequest, TaskUpdateRequest } from '@/types'
export const dashboardApi = {
  overview:()=>request<DashboardOverview>({method:'GET',url:'/dashboard/overview'}),
  calendar:(params:{view:CalendarView;date:string})=>request<CalendarData>({method:'GET',url:'/dashboard/calendar',params}),
}
export const tasksApi = {
  list:(params?:TaskQuery)=>request<CursorPage<Task>>({method:'GET',url:'/tasks',params}),
  create:(body:TaskCreateRequest,key=createClientId())=>request<Task>({method:'POST',url:'/tasks',data:body,headers:idempotencyHeaders(key)}),
  get:(id:string)=>request<Task>({method:'GET',url:`/tasks/${id}`}),
  update:(id:string,version:number,body:TaskUpdateRequest)=>request<Task>({method:'PATCH',url:`/tasks/${id}`,data:body,headers:versionHeaders(version)}),
  updateSchedule:(id:string,version:number,body:TaskScheduleRequest)=>request<Task>({method:'PATCH',url:`/tasks/${id}/schedule`,data:body,headers:versionHeaders(version)}),
  updateCalendar:(id:string,version:number,body:TaskCalendarUpdateRequest)=>request<Task>({method:'PATCH',url:`/tasks/${id}/calendar`,data:body,headers:versionHeaders(version)}),
  updateProgress:(id:string,version:number,body:TaskProgressRequest)=>request<Task>({method:'PATCH',url:`/tasks/${id}/progress`,data:body,headers:versionHeaders(version)}),
  start:(id:string)=>request<Task>({method:'POST',url:`/tasks/${id}:start`}),
  complete:(id:string,actual_minutes?:number|null)=>request<Task>({method:'POST',url:`/tasks/${id}:complete`,data:actual_minutes===undefined?{}:{actual_minutes}}),
  postpone:(id:string,body:TaskPostponeRequest)=>request<Task>({method:'POST',url:`/tasks/${id}:postpone`,data:body}),
  remove:(id:string,version:number)=>request<void>({method:'DELETE',url:`/tasks/${id}`,headers:versionHeaders(version)}),
  activities:(id:string,params?:CursorQuery)=>request<CursorPage<ActivityLog>>({method:'GET',url:`/tasks/${id}/activities`,params}),
  batchComplete:(task_ids:string[],key=createClientId())=>request<BatchCommandResult>({method:'POST',url:'/tasks:batch-complete',data:{task_ids},headers:idempotencyHeaders(key)}),
  batchDelete:(task_ids:string[],key=createClientId())=>request<BatchCommandResult>({method:'POST',url:'/tasks:batch-delete',data:{task_ids},headers:idempotencyHeaders(key)}),
}
