import { idempotencyHeaders, request, versionHeaders } from './http'
import { createClientId } from '@/utils/client-id'
import type { AvailableChannel, CursorPage, DeliveryQuery, NotificationDelivery, NotificationItem, NotificationQuery, Reminder, ReminderChannel, ReminderCreateOptions, ReminderQuery } from '@/types'
export const remindersApi = {
  list:(params?:ReminderQuery)=>request<CursorPage<Reminder>>({method:'GET',url:'/reminders',params}),
  createOptions:()=>request<ReminderCreateOptions>({method:'GET',url:'/reminders/create-options'}),
  create:(body:{task_id:string;lead_minutes:number;channels:ReminderChannel[]},key=createClientId())=>request<Reminder>({method:'POST',url:'/reminders',data:body,headers:idempotencyHeaders(key)}),
  update:(id:string,version:number,body:{lead_minutes?:number;channels?:ReminderChannel[]})=>request<Reminder>({method:'PATCH',url:`/reminders/${id}`,data:body,headers:versionHeaders(version)}),
  remove:(id:string)=>request<void>({method:'DELETE',url:`/reminders/${id}`}),
  notifications:(params?:NotificationQuery)=>request<CursorPage<NotificationItem>>({method:'GET',url:'/notifications',params}),
  markRead:(id:string)=>request<void>({method:'POST',url:`/notifications/${id}:read`}),
  deliveries:(params?:DeliveryQuery)=>request<CursorPage<NotificationDelivery>>({method:'GET',url:'/notification-deliveries',params}),
  availableChannels:()=>request<{channels:AvailableChannel[]}>({method:'GET',url:'/user/available-channels'}),
}
