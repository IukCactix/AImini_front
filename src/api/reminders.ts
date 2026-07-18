import { idempotencyHeaders, request, versionHeaders } from './http'
import type { AvailableChannel, CursorPage, NotificationDelivery, NotificationItem, Reminder, ReminderChannel } from '@/types'
export const remindersApi = {
  list:(params?:{cursor?:string;limit?:number;task_id?:string})=>request<CursorPage<Reminder>>({method:'GET',url:'/reminders',params}),
  create:(body:{task_id:string;lead_minutes:number;channels:ReminderChannel[]},key=crypto.randomUUID())=>request<Reminder>({method:'POST',url:'/reminders',data:body,headers:idempotencyHeaders(key)}),
  update:(id:string,version:number,body:{lead_minutes:number;channels:ReminderChannel[]})=>request<Reminder>({method:'PATCH',url:`/reminders/${id}`,data:body,headers:versionHeaders(version)}),
  remove:(id:string)=>request<void>({method:'DELETE',url:`/reminders/${id}`}),
  notifications:(params?:{cursor?:string;limit?:number})=>request<CursorPage<NotificationItem>>({method:'GET',url:'/notifications',params}),
  markRead:(id:string)=>request<void>({method:'POST',url:`/notifications/${id}:read`}),
  deliveries:(params?:{cursor?:string;limit?:number})=>request<CursorPage<NotificationDelivery>>({method:'GET',url:'/notification-deliveries',params}),
  availableChannels:()=>request<{channels:AvailableChannel[]}>({method:'GET',url:'/user/available-channels'}),
}
