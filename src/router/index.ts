import { createRouter, createWebHistory } from 'vue-router'
import UserLayout from '@/layouts/UserLayout.vue'
import AdminLayout from '@/layouts/AdminLayout.vue'
import { tokenStore } from '@/api/http'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', component: () => import('@/views/auth/LoginView.vue'), meta: { public: true, title: '登录' } },
    { path: '/', redirect: '/calendar' },
    {
      path: '/', component: UserLayout, children: [
        { path: 'goal', component: () => import('@/views/user/IntentView.vue'), meta: { title: '智能对话' } },
        { path: 'plan/:id?', component: () => import('@/views/user/PlanView.vue'), meta: { title: '计划预览与确认' } },
        { path: 'calendar', component: () => import('@/views/user/CalendarView.vue'), meta: { title: '任务日程看板' } },
        { path: 'progress', component: () => import('@/views/user/ProgressView.vue'), meta: { title: '任务看板' } },
        { path: 'tasks/:id', component: () => import('@/views/user/TaskDetailView.vue'), meta: { title: '任务详情' } },
        { path: 'reminders', component: () => import('@/views/user/RemindersView.vue'), meta: { title: '提醒与通知' } },
        { path: 'reports', component: () => import('@/views/user/ReportsView.vue'), meta: { title: '自动复盘' } },
        { path: 'profile', component: () => import('@/views/user/ProfileView.vue'), meta: { title: '个人中心' } },
      ],
    },
    {
      path: '/admin', component: AdminLayout, meta: { admin: true }, children: [
        { path: '', redirect: '/admin/metrics' },
        { path: 'users', component: () => import('@/views/admin/UsersView.vue'), meta: { admin: true, title: '用户与权限' } },
        { path: 'agents', component: () => import('@/views/admin/AgentsView.vue'), meta: { admin: true, title: 'Agent 配置' } },
        { path: 'traces', component: () => import('@/views/admin/TracesView.vue'), meta: { admin: true, title: '全链路日志' } },
        { path: 'notifications', component: () => import('@/views/admin/NotificationsView.vue'), meta: { admin: true, title: '通知渠道配置' } },
        { path: 'metrics', component: () => import('@/views/admin/MetricsView.vue'), meta: { admin: true, title: '效果评估' } },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/calendar' },
  ],
})

router.beforeEach(async to => {
  if (to.meta.public) return true
  if (import.meta.env.VITE_SKIP_AUTH === 'true' && to.path === '/goal') return true
  if (!tokenStore.access()) return { path: '/login', query: { redirect: to.fullPath } }
  const auth = useAuthStore()
  if (!auth.initialized) await auth.loadMe()
  if (!auth.user) return { path: '/login', query: { redirect: to.fullPath } }
  if (to.meta.admin && !auth.isAdmin) return '/calendar'
  return true
})
router.afterEach(to => { document.title = `${String(to.meta.title || 'FlowPilot')} · FlowPilot` })
export default router
