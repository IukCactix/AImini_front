import { idempotencyHeaders, request, versionHeaders } from './http'
import type { ActivityLog, CalendarData, CalendarView, CursorPage, DashboardOverview, Priority, Task, TaskStatus, Visibility } from '@/types'
export interface TaskQuery { status?:TaskStatus; overdue?:boolean; priority?:Priority; start_at?:string; end_at?:string; keyword?:string; cursor?:string; limit?:number }
export const dashboardApi = {
  overview:()=>request<DashboardOverview>({method:'GET',url:'/dashboard/overview'}),
  calendar:(params:{view:CalendarView;date:string})=>request<CalendarData>({method:'GET',url:'/dashboard/calendar',params}),
}
export const tasksApi = {
  list:(params?:TaskQuery)=>request<CursorPage<Task>>({method:'GET',url:'/tasks',params}),
  create:(body:{title:string;description?:string;priority:Priority;visibility:Visibility;planned_start_at?:string;planned_end_at?:string;deadline_at?:string;estimated_minutes?:number},key=crypto.randomUUID())=>request<Task>({method:'POST',url:'/tasks',data:body,headers:idempotencyHeaders(key)}),
  get:(id:string)=>request<Task>({method:'GET',url:`/tasks/${id}`}),
  update:(id:string,version:number,body:Partial<Pick<Task,'title'|'description'|'priority'|'visibility'>>)=>request<Task>({method:'PATCH',url:`/tasks/${id}`,data:body,headers:versionHeaders(version)}),
  updateSchedule:(id:string,version:number,body:{planned_start_at:string;planned_end_at:string})=>request<Task>({method:'PATCH',url:`/tasks/${id}/schedule`,data:body,headers:versionHeaders(version)}),
  updateProgress:(id:string,version:number,body:{progress:number;actual_minutes?:number|null})=>request<Task>({method:'PATCH',url:`/tasks/${id}/progress`,data:body,headers:versionHeaders(version)}),
  start:(id:string)=>request<Task>({method:'POST',url:`/tasks/${id}:start`}),
  complete:(id:string,actual_minutes?:number|null)=>request<Task>({method:'POST',url:`/tasks/${id}:complete`,data:{actual_minutes}}),
  postpone:(id:string,body:{new_planned_start_at:string;new_planned_end_at:string;reason:string})=>request<Task>({method:'POST',url:`/tasks/${id}:postpone`,data:body}),
  remove:(id:string,version:number)=>request<void>({method:'DELETE',url:`/tasks/${id}`,headers:versionHeaders(version)}),
  activities:(id:string,params?:{cursor?:string;limit?:number})=>request<CursorPage<ActivityLog>>({method:'GET',url:`/tasks/${id}/activities`,params}),
  batchComplete:(task_ids:string[],key=crypto.randomUUID())=>request<{succeeded_ids:string[];failed:Array<{task_id:string;code:string}>}>({method:'POST',url:'/tasks:batch-complete',data:{task_ids},headers:idempotencyHeaders(key)}),
  batchDelete:(task_ids:string[],key=crypto.randomUUID())=>request<{succeeded_ids:string[];failed:Array<{task_id:string;code:string}>}>({method:'POST',url:'/tasks:batch-delete',data:{task_ids},headers:idempotencyHeaders(key)}),
}
