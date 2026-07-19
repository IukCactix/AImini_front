<template>
  <el-container class="shell user-shell">
    <el-aside :width="asideWidth" class="aside" :class="{ 'is-collapsed': collapsed }">
      <div class="brand-zone">
        <div class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></div>
        <div class="brand-copy">
          <div class="brand-name">FlowPilot</div>
          <div class="brand-caption">AI Task Workspace</div>
        </div>
        <button class="collapse-toggle" type="button" :aria-label="collapsed ? '展开侧边栏' : '收起侧边栏'" @click="collapsed = !collapsed">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="collapsed ? 'm9 6 6 6-6 6' : 'm15 6-6 6 6 6'" /></svg>
        </button>
      </div>

      <div class="sidebar-profile">
        <div class="sidebar-avatar">{{ auth.user?.display_name?.slice(0, 1) || 'U' }}</div>
        <div class="sidebar-profile__copy">
          <strong>{{ auth.user?.display_name || 'FlowPilot 用户' }}</strong>
          <small>{{ roleName[auth.user?.role || 'USER'] }} · 个人工作区</small>
        </div>
        <span class="online-dot" title="在线"></span>
      </div>

      <button class="ai-create-button" type="button" @click="router.push('/goal')">
        <span class="ai-create-button__spark">✦</span>
        <span class="ai-create-button__label">让 AI 安排任务</span>
        <span class="ai-create-button__key">⌘K</span>
      </button>

      <el-menu router :default-active="$route.path" class="menu" :collapse="collapsed" :collapse-transition="false">
        <div class="nav-section-title"><span>我的工作</span></div>
        <el-menu-item index="/goal" title="智能对话">
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 18.5V17a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1.5M9 8a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z"/><path d="M18 4v4M16 6h4"/></svg>
          <span class="nav-label">智能对话</span><span class="nav-feature">AI</span>
        </el-menu-item>
        <el-menu-item index="/calendar" title="我的一天">
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
          <span class="nav-label">我的一天</span><span class="nav-count">{{ route.path.startsWith('/calendar') ? '•' : '' }}</span>
        </el-menu-item>
        <el-menu-item index="/progress" title="任务看板">
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 8h8M8 12h5M8 16h7"/></svg>
          <span class="nav-label">任务看板</span>
        </el-menu-item>
        <el-menu-item index="/reminders" title="提醒通知">
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></svg>
          <span class="nav-label">提醒通知</span>
        </el-menu-item>

        <div class="nav-section-title"><span>洞察</span></div>
        <el-menu-item index="/reports" title="自动复盘">
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V4h16v16H4Z"/><path d="M8 16v-4M12 16V8M16 16v-6"/></svg>
          <span class="nav-label">自动复盘</span>
        </el-menu-item>
        <el-menu-item index="/profile" title="个人中心">
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
          <span class="nav-label">个人中心</span>
        </el-menu-item>

        <template v-if="auth.isAdmin">
          <div class="nav-section-title nav-section-title--admin"><span>管理</span></div>
          <el-menu-item index="/admin/metrics" class="admin-entry" title="进入管理端">
            <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 7v5c0 5 3.5 8 8 9 4.5-1 8-4 8-9V7l-8-4Z"/><path d="M9 12l2 2 4-4"/></svg>
            <span class="nav-label">管理控制台</span><span class="admin-entry__arrow">↗</span>
          </el-menu-item>
        </template>
      </el-menu>

      <div class="sidebar-smart-card">
        <div class="sidebar-smart-card__icon">✦</div>
        <div><strong>AI 协同在线</strong><small>写入操作仍由你确认</small></div>
      </div>

      <div class="aside-foot">
        <span class="connection-indicator"></span>
        <div><strong>服务连接正常</strong><small>接口契约保持冻结</small></div>
        <el-button link @click="logout">退出</el-button>
      </div>
    </el-aside>

    <el-container class="workspace">
      <el-header class="header">
        <div class="header-context">
          <button class="mobile-menu-button" type="button" @click="collapsed = !collapsed" aria-label="切换菜单">
            <svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
          </button>
          <div class="header-context__copy">
            <span class="header-kicker">{{ currentSection.kicker }}</span>
            <span class="header-title">{{ currentSection.title }}</span>
          </div>
        </div>

        <div class="command-bar" role="presentation">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
          <span>搜索任务，或告诉 AI 你想完成什么</span>
          <kbd>⌘ K</kbd>
        </div>

        <div class="header-actions">
          <div class="engine-pill"><span></span>AI 在线</div>
          <div class="header-date"><strong>{{ currentDate.day }}</strong><small>{{ currentDate.date }}</small></div>
          <el-dropdown trigger="click" placement="bottom-end" @command="handleAvatarCommand">
            <button class="avatar-trigger" type="button" aria-label="打开用户菜单">
              <span class="user-avatar">{{ auth.user?.display_name?.slice(0, 1) || 'U' }}</span>
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="profile">个人中心</el-dropdown-item>
                <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>
      <el-main class="main"><router-view /></el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { roleName } from '@/utils/format'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const collapsed = ref(false)
const asideWidth = computed(() => collapsed.value ? '78px' : '246px')

const currentDate = computed(() => {
  const now = new Date()
  return {
    day: new Intl.DateTimeFormat('zh-CN', { weekday:'short' }).format(now),
    date: new Intl.DateTimeFormat('zh-CN', { month:'numeric', day:'numeric' }).format(now),
  }
})
const currentSection = computed(() => {
  const path = route.path
  if (path.startsWith('/goal')) return { kicker: 'AI ASSISTANT', title: '智能对话' }
  if (path.startsWith('/plan')) return { kicker: 'PLAN REVIEW', title: '计划预览' }
  if (path.startsWith('/tasks')) return { kicker: 'TASK DETAIL', title: '任务详情' }
  if (path.startsWith('/progress')) return { kicker: 'TASK BOARD', title: '任务看板' }
  if (path.startsWith('/reminders')) return { kicker: 'NOTIFICATIONS', title: '提醒通知' }
  if (path.startsWith('/reports')) return { kicker: 'AI REVIEW', title: '自动复盘' }
  if (path.startsWith('/profile')) return { kicker: 'SETTINGS', title: '个人中心' }
  return { kicker: 'MY DAY', title: '我的一天' }
})

async function logout() {
  await auth.logout()
  router.replace('/login')
}
async function handleAvatarCommand(command:string) {
  if (command === 'profile') await router.push('/profile')
  else if (command === 'logout') await logout()
}
</script>

<style scoped>
.shell{min-height:100vh;height:100%;background:#f6f7fb}
.aside{position:relative;display:flex;flex-direction:column;overflow:hidden;border-right:1px solid #e6e8ef;background:#fbfbfc;color:#303646;box-shadow:4px 0 24px rgba(31,38,62,.035);transition:width var(--fp-duration-slow) var(--fp-ease)}
.brand-zone{position:relative;display:flex;align-items:center;gap:11px;height:70px;padding:0 15px 0 18px;border-bottom:1px solid #eceef3}
.brand-mark{position:relative;width:36px;height:36px;flex:0 0 auto;border-radius:12px;background:linear-gradient(145deg,#665cf1,#8c66f4);box-shadow:0 9px 20px rgba(100,91,229,.22)}
.brand-mark span{position:absolute;width:8px;height:8px;border-radius:50%;background:#fff}.brand-mark span:nth-child(1){left:8px;top:8px}.brand-mark span:nth-child(2){right:8px;top:8px}.brand-mark span:nth-child(3){left:14px;bottom:8px}
.brand-copy{min-width:0;flex:1}.brand-name{color:#1e2433;font-size:19px;font-weight:800;letter-spacing:-.04em}.brand-caption{margin-top:-1px;color:#9aa1b1;font-size:9px;font-weight:700;letter-spacing:.09em;text-transform:uppercase}
.collapse-toggle,.mobile-menu-button{display:grid;place-items:center;border:0;background:transparent;color:#81899a;cursor:pointer}.collapse-toggle{width:29px;height:29px;border-radius:8px}.collapse-toggle:hover{background:#f0f1f5;color:#424a5c}.collapse-toggle svg,.mobile-menu-button svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.sidebar-profile{display:flex;align-items:center;gap:10px;margin:14px 12px 8px;padding:10px;border-radius:12px}.sidebar-profile:hover{background:#f3f4f7}.sidebar-avatar,.user-avatar{display:grid;place-items:center;border-radius:50%;color:#fff;font-weight:750;background:linear-gradient(145deg,#f0a44a,#df6d70)}.sidebar-avatar{width:34px;height:34px;flex:0 0 auto;font-size:13px}.sidebar-profile__copy{min-width:0;flex:1}.sidebar-profile__copy strong,.sidebar-profile__copy small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sidebar-profile__copy strong{color:#2c3342;font-size:12px}.sidebar-profile__copy small{margin-top:2px;color:#9ba2b0;font-size:10px}.online-dot{width:7px;height:7px;border-radius:50%;background:#39bf8a;box-shadow:0 0 0 3px #daf5ea}
.ai-create-button{display:flex;align-items:center;gap:9px;min-height:40px;margin:4px 14px 9px;padding:0 11px;border:0;border-radius:10px;background:#5b57dc;color:#fff;box-shadow:0 7px 18px rgba(91,87,220,.19);cursor:pointer}.ai-create-button:hover{background:#4f4bc7}.ai-create-button__spark{font-size:17px}.ai-create-button__label{flex:1;text-align:left;font-size:12px;font-weight:720}.ai-create-button__key{padding:2px 5px;border:1px solid rgba(255,255,255,.25);border-radius:5px;color:#dddfff;font-size:9px}
.menu{position:relative;flex:1;overflow-y:auto;border-right:0!important;background:transparent!important;padding:3px 10px 12px}.menu :deep(.el-menu-item){height:39px;margin:2px 0;padding:0 10px!important;border-radius:9px;color:#596174;font-size:12px}.menu :deep(.el-menu-item:hover){background:#f0f1f5;color:#282f40}.menu :deep(.el-menu-item.is-active){background:#ebeafd;color:#4e49c8;font-weight:720}.menu :deep(.el-menu-item.is-active::before){content:"";position:absolute;left:0;width:3px;height:22px;border-radius:0 4px 4px 0;background:#625de3}.nav-icon{width:18px;height:18px;flex:0 0 auto;margin-right:11px;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round}.nav-label{min-width:0;flex:1}.nav-feature,.nav-count{color:#a2a8b5;font-family:var(--fp-font-mono);font-size:9px}.nav-count{color:#625de3;font-size:15px}.nav-section-title{height:31px;display:flex;align-items:flex-end;padding:0 9px 6px;color:#a3a9b5;font-size:9px;font-weight:760;letter-spacing:.08em;text-transform:uppercase}.nav-section-title--admin{margin-top:4px}.admin-entry__arrow{color:#858c9a}
.sidebar-smart-card{display:flex;align-items:center;gap:9px;margin:8px 12px;padding:10px;border:1px solid #e7e5fb;border-radius:12px;background:linear-gradient(135deg,#f6f4ff,#f8fbff)}.sidebar-smart-card__icon{display:grid;place-items:center;width:28px;height:28px;border-radius:9px;background:#e8e5ff;color:#5a54d8}.sidebar-smart-card strong,.sidebar-smart-card small{display:block}.sidebar-smart-card strong{color:#4c4a78;font-size:11px}.sidebar-smart-card small{margin-top:2px;color:#9293a8;font-size:9px}
.aside-foot{display:flex;align-items:center;gap:8px;min-height:59px;padding:9px 13px;border-top:1px solid #eceef3}.connection-indicator{width:7px;height:7px;border-radius:50%;background:#40bf8c}.aside-foot>div{min-width:0;flex:1}.aside-foot strong,.aside-foot small{display:block}.aside-foot strong{color:#596174;font-size:10px}.aside-foot small{color:#a0a6b2;font-size:9px}.aside-foot :deep(.el-button){font-size:10px;color:#9299a8}
.workspace{min-width:0}.header{display:flex;align-items:center;justify-content:space-between;gap:20px;height:70px!important;padding:0 27px;border-bottom:1px solid #e9ebf1;background:rgba(255,255,255,.88);backdrop-filter:blur(18px)}.header-context{display:flex;align-items:center;gap:10px;min-width:190px}.header-context__copy span{display:block}.header-kicker{color:#9ba2b1;font-family:var(--fp-font-mono);font-size:8px;font-weight:760;letter-spacing:.11em}.header-title{margin-top:1px;color:#252b3a;font-size:15px;font-weight:750}.mobile-menu-button{display:none;width:34px;height:34px;border-radius:9px}.command-bar{display:flex;align-items:center;gap:10px;width:min(470px,40vw);height:38px;padding:0 12px;border:1px solid #e4e6ed;border-radius:10px;background:#f7f8fa;color:#979eac}.command-bar svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8}.command-bar span{overflow:hidden;flex:1;text-overflow:ellipsis;white-space:nowrap;font-size:11px}.command-bar kbd{padding:2px 6px;border:1px solid #dfe2e9;border-radius:5px;background:#fff;color:#8d94a1;font-family:var(--fp-font-mono);font-size:9px}.header-actions{display:flex;align-items:center;gap:13px}.engine-pill{display:flex;align-items:center;gap:6px;padding:5px 9px;border:1px solid #e4e6ed;border-radius:999px;color:#697183;font-size:10px;background:#fff}.engine-pill span{width:6px;height:6px;border-radius:50%;background:#36bd86;box-shadow:0 0 0 3px #dff6ed}.header-date{padding-right:13px;border-right:1px solid #e7e9ef;text-align:right}.header-date strong,.header-date small{display:block}.header-date strong{color:#4a5263;font-size:10px}.header-date small{color:#9aa1af;font-size:9px}.avatar-trigger{display:grid;place-items:center;padding:0;border:0;border-radius:50%;background:transparent;cursor:pointer}.avatar-trigger:focus-visible{outline:3px solid rgba(91,87,220,.18);outline-offset:3px}.user-avatar{width:33px;height:33px;font-size:12px}.main{min-width:0;padding:0!important;overflow:auto;background:#f6f7fb}
.aside.is-collapsed .brand-copy,.aside.is-collapsed .sidebar-profile__copy,.aside.is-collapsed .online-dot,.aside.is-collapsed .ai-create-button__label,.aside.is-collapsed .ai-create-button__key,.aside.is-collapsed .nav-section-title,.aside.is-collapsed .nav-label,.aside.is-collapsed .nav-feature,.aside.is-collapsed .nav-count,.aside.is-collapsed .sidebar-smart-card>div:last-child,.aside.is-collapsed .aside-foot>div,.aside.is-collapsed .aside-foot .el-button{display:none}.aside.is-collapsed .brand-zone{justify-content:center;padding-inline:10px}.aside.is-collapsed .collapse-toggle{position:absolute;right:5px;bottom:5px;z-index:3;display:grid;width:24px;height:24px;background:#f0f1f5;color:#4c5363}.aside.is-collapsed .sidebar-profile{justify-content:center;margin-inline:10px;padding-inline:0}.aside.is-collapsed .ai-create-button{justify-content:center;margin-inline:13px;padding:0}.aside.is-collapsed .nav-icon{margin-right:0}.aside.is-collapsed .menu :deep(.el-menu-item){justify-content:center;padding:0!important}.aside.is-collapsed .sidebar-smart-card{justify-content:center;padding-inline:0}.aside.is-collapsed .aside-foot{justify-content:center}
@media(max-width:1050px){.command-bar{display:none}.header-context{flex:1}}
@media(max-width:767px){.aside{position:fixed!important;z-index:40;left:0;top:0;bottom:0;transform:translateX(-100%)}.aside:not(.is-collapsed){width:246px!important;transform:translateX(0);box-shadow:20px 0 50px rgba(31,38,62,.18)}.aside.is-collapsed{width:0!important}.header{height:58px!important;padding:0 14px}.mobile-menu-button{display:grid}.header-kicker,.header-date,.engine-pill{display:none}.header-actions{gap:7px}.header-context{min-width:0}.header-title{font-size:14px}}
</style>
