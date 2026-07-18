import dayjs from 'dayjs'
import type { Priority, ReminderChannel, RoleCode, TaskStatus } from '@/types'
export const fmtDateTime = (value?: string | null) => value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '-'
export const fmtDate = (value?: string | null) => value ? dayjs(value).format('YYYY-MM-DD') : '-'
export const fmtMinutes = (minutes?: number | null) => minutes == null ? '-' : minutes < 60 ? `${minutes} 分钟` : `${(minutes / 60).toFixed(minutes % 60 ? 1 : 0)} 小时`
export const roleName: Record<RoleCode, string> = { SUPER_ADMIN: '超级管理员', ADMIN: '管理员', USER: '普通用户' }
export const statusName: Record<TaskStatus, string> = { PENDING: '待开始', IN_PROGRESS: '进行中', DONE: '已完成', CANCELLED: '已取消' }
export const priorityName: Record<Priority, string> = { HIGH: '高', MEDIUM: '中', LOW: '低' }
export const priorityText = (priority?: string | null) => ({ HIGH:'高', MEDIUM:'中', MID:'中', LOW:'低' } as Record<string,string>)[String(priority || '')] || (priority ? String(priority) : '未设置')
export const channelName: Record<ReminderChannel, string> = { IN_APP: '站内信', WECHAT_OFFICIAL_ACCOUNT: '微信公众号', EMAIL: '邮件' }
export const statusTagType = (status: TaskStatus) => status === 'DONE' ? 'success' : status === 'IN_PROGRESS' ? 'primary' : status === 'CANCELLED' ? 'info' : 'warning'
export const priorityTagType = (priority: Priority | string) => priority === 'HIGH' ? 'danger' : ['MEDIUM','MID'].includes(priority) ? 'warning' : 'info'
