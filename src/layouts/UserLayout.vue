<template>
  <el-container class="shell user-shell">
    <el-aside :width="asideWidth" class="aside" :class="{ 'is-collapsed': collapsed }">
      <div class="brand-zone">
        <div class="brand-mark" aria-hidden="true"></div>
        <div class="brand-copy">
          <div class="brand-name">FlowPilot</div>
          <div class="brand-caption">清晰航线 · 由你确认</div>
        </div>
        <button
          class="collapse-toggle"
          type="button"
          :aria-label="collapsed ? '展开侧边栏' : '收起侧边栏'"
          :title="collapsed ? '展开侧边栏' : '收起侧边栏'"
          @click="collapsed = !collapsed"
        >
          <span aria-hidden="true">{{ collapsed ? '›' : '‹' }}</span>
        </button>
      </div>

      <el-menu router :default-active="$route.path" class="menu" :collapse="collapsed" :collapse-transition="false">
        <div class="nav-section-title">计划</div>
        <el-menu-item index="/goal" title="智能对话">
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18.5V17a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1.5M9 8a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z"/><path d="M18 4v4M16 6h4"/></svg>
          <span class="nav-label">智能对话</span><span class="nav-feature">U-001</span>
        </el-menu-item>
        <el-menu-item index="/calendar" title="日程看板">
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18M7 14h3M14 14h3M7 17h3"/></svg>
          <span class="nav-label">日程看板</span><span class="nav-feature">U-004</span>
        </el-menu-item>

        <div class="nav-section-title">执行</div>
        <el-menu-item index="/progress" title="进度追踪">
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V9M10 19V5M16 19v-7M22 19V3"/></svg>
          <span class="nav-label">进度追踪</span><span class="nav-feature">U-005</span>
        </el-menu-item>
        <el-menu-item index="/reminders" title="提醒通知">
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></svg>
          <span class="nav-label">提醒通知</span><span class="nav-feature">U-007</span>
        </el-menu-item>

        <div class="nav-section-title">复盘与设置</div>
        <el-menu-item index="/reports" title="自动复盘">
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V4h16v16H4Z"/><path d="M8 16v-4M12 16V8M16 16v-6"/></svg>
          <span class="nav-label">自动复盘</span><span class="nav-feature">U-008</span>
        </el-menu-item>
        <el-menu-item index="/profile" title="个人中心">
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
          <span class="nav-label">个人中心</span><span class="nav-feature">U-009</span>
        </el-menu-item>

        <template v-if="auth.isAdmin">
          <div class="nav-section-title nav-section-title--admin">管理入口</div>
          <el-menu-item index="/admin/metrics" class="admin-entry" title="进入管理端">
            <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 7v5c0 5 3.5 8 8 9 4.5-1 8-4 8-9V7l-8-4Z"/><path d="M9 12l2 2 4-4"/></svg>
            <span class="nav-label">进入管理端</span>
          </el-menu-item>
        </template>
      </el-menu>

      <div class="aside-foot">
        <span class="route-status-dot"></span>
        <div><strong>服务已连接</strong><small>业务结果以后端为准</small></div>
      </div>
    </el-aside>

    <el-container class="workspace">
      <el-header class="header">
        <div class="header-context">
          <span class="header-kicker">ACTION CENTER</span>
          <span class="header-title">AI 日程协同助手</span>
        </div>
        <div class="user-zone">
          <el-tag size="small">{{ roleName[auth.user?.role || 'USER'] }}</el-tag>
          <el-dropdown trigger="click" placement="bottom-end" @command="handleAvatarCommand">
            <button class="avatar-trigger" type="button" aria-label="打开用户菜单">
              <span class="user-avatar" aria-hidden="true">{{ auth.user?.display_name?.slice(0, 1) || 'U' }}</span>
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="profile">个人中心</el-dropdown-item>
                <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
          <span class="user-name">{{ auth.user?.display_name }}</span>
        </div>
      </el-header>
      <el-main class="main"><router-view /></el-main>
      <InAppReminderPopup />
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { roleName } from '@/utils/format'
import InAppReminderPopup from '@/components/user/InAppReminderPopup.vue'

const auth = useAuthStore()
const router = useRouter()
const collapsed = ref(false)
const asideWidth = computed(() => collapsed.value ? '72px' : '240px')

async function logout() {
  await auth.logout()
  await router.replace('/login')
}
async function handleAvatarCommand(command: string) {
  if (command === 'profile') await router.push('/profile')
  else if (command === 'logout') await logout()
}
</script>

<style scoped>
.shell{min-height:100vh;height:100%;background:var(--fp-color-canvas)}
.aside{position:relative;display:flex;flex-direction:column;overflow:hidden;background:var(--fp-color-sidebar);color:var(--fp-color-sidebar-text);box-shadow:inset -1px 0 rgba(255,255,255,.05);transition:width var(--fp-duration-slow) var(--fp-ease)}
.aside::after{content:"";position:absolute;inset:0;pointer-events:none;opacity:.035;background-image:linear-gradient(rgba(255,255,255,.45) 1px,transparent 1px);background-size:100% 44px}
.brand-zone{position:relative;z-index:2;height:78px;display:flex;align-items:center;gap:12px;padding:0 14px 0 20px;border-bottom:1px solid rgba(255,255,255,.08)}
.brand-copy{min-width:0;flex:1}.brand-name{color:#fff;font-size:19px;font-weight:760;letter-spacing:-.02em}.brand-caption{margin-top:1px;color:#91a2ba;font-size:10px;letter-spacing:.04em;white-space:nowrap}
.collapse-toggle{display:grid;place-items:center;width:28px;height:28px;flex:0 0 auto;border:1px solid rgba(155,182,243,.22);border-radius:8px;color:#aebbd0;background:rgba(255,255,255,.04);cursor:pointer;transition:background-color var(--fp-duration-fast),color var(--fp-duration-fast),border-color var(--fp-duration-fast)}
.collapse-toggle:hover,.collapse-toggle:focus-visible{color:#fff;border-color:rgba(155,182,243,.5);background:rgba(91,130,229,.18)}
.collapse-toggle:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(91,130,229,.24)}
.collapse-toggle span{font-size:22px;line-height:1;transform:translateY(-1px)}
.menu{position:relative;z-index:1;flex:1;overflow-y:auto;border:0;background:transparent;padding:14px 10px 18px}.menu:not(.el-menu--collapse){width:auto}
.nav-section-title{padding:13px 12px 7px;color:#8091aa;font-size:10px;font-weight:750;letter-spacing:.12em;text-transform:uppercase}.nav-section-title--admin{margin-top:7px;padding-top:17px;border-top:1px solid rgba(255,255,255,.08)}
.menu :deep(.el-menu-item){position:relative;height:42px;margin:2px 0;padding:0 11px!important;border-radius:8px;color:#bdc9db;gap:10px;transition:background-color var(--fp-duration-fast) var(--fp-ease),color var(--fp-duration-fast) var(--fp-ease)}
.menu :deep(.el-menu-item)::before{content:"";position:absolute;left:-10px;top:8px;bottom:8px;width:3px;border-radius:0 3px 3px 0;background:transparent}.menu :deep(.el-menu-item:hover){background:rgba(255,255,255,.06);color:#fff}.menu :deep(.el-menu-item.is-active){background:rgba(91,130,229,.16);color:#fff}.menu :deep(.el-menu-item.is-active)::before{background:#8caaf4}
.nav-icon{width:18px;height:18px;flex:0 0 auto;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.nav-label{min-width:0;flex:1;font-size:13px;font-weight:600}.nav-feature{color:#71839e;font-family:var(--fp-font-mono);font-size:9px;letter-spacing:.02em}.admin-entry{margin-top:2px!important;border:1px solid rgba(155,182,243,.16)}
.aside-foot{position:relative;z-index:1;display:flex;align-items:center;gap:10px;margin:0 12px 14px;padding:11px 12px;border:1px solid rgba(255,255,255,.09);border-radius:10px;background:rgba(255,255,255,.035)}.aside-foot strong,.aside-foot small{display:block}.aside-foot strong{color:#dce5f4;font-size:11px}.aside-foot small{margin-top:1px;color:#8091aa;font-size:9px}.route-status-dot{width:8px;height:8px;border-radius:50%;background:#59c79f;box-shadow:0 0 0 4px rgba(89,199,159,.11)}
.aside.is-collapsed .brand-zone{justify-content:center;padding:0}.aside.is-collapsed .brand-copy,.aside.is-collapsed .nav-section-title,.aside.is-collapsed .nav-label,.aside.is-collapsed .nav-feature,.aside.is-collapsed .aside-foot{display:none}.aside.is-collapsed .collapse-toggle{position:absolute;right:4px;bottom:4px;width:22px;height:22px;border-radius:7px}.aside.is-collapsed .collapse-toggle span{font-size:18px}.aside.is-collapsed .menu{padding-inline:8px}.aside.is-collapsed .menu :deep(.el-menu-item){justify-content:center;padding:0!important}.aside.is-collapsed .menu :deep(.el-menu-item)::before{left:-8px}.aside.is-collapsed .nav-icon{width:20px;height:20px}
.workspace{min-width:0}.header{height:var(--fp-header-height);display:flex;align-items:center;justify-content:space-between;gap:20px;padding:0 25px;border-bottom:1px solid var(--fp-color-border);background:rgba(255,255,255,.94);backdrop-filter:blur(12px)}.header-context{display:flex;align-items:center;gap:10px;min-width:0}.header-kicker{color:var(--fp-color-brand-700);font-family:var(--fp-font-mono);font-size:9px;font-weight:750;letter-spacing:.1em}.header-title{color:var(--fp-color-text);font-size:13px;font-weight:650}.user-zone{display:flex;align-items:center;gap:9px;min-width:0}.avatar-trigger{display:grid;place-items:center;padding:0;border:0;background:transparent;cursor:pointer}.user-avatar{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;background:var(--fp-color-brand-100);color:var(--fp-color-brand-700);font-weight:750}.user-name{max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--fp-color-text-strong);font-size:13px;font-weight:600}.main{min-width:0;padding:0;background:var(--fp-color-canvas);overflow:auto}
@media(max-width:900px) and (min-width:768px){.aside{width:72px!important}.brand-zone{justify-content:center;padding:0}.brand-copy,.nav-section-title,.nav-label,.nav-feature,.aside-foot{display:none}.collapse-toggle{position:absolute;right:4px;bottom:4px;width:22px;height:22px}.menu{padding-inline:8px}.menu :deep(.el-menu-item){justify-content:center;padding:0!important}.menu :deep(.el-menu-item)::before{left:-8px}.nav-icon{width:20px;height:20px}}
@media(max-width:767px){.shell{display:flex;flex-direction:column}.aside,.aside.is-collapsed{position:relative;width:100%!important;height:auto!important;flex:0 0 auto}.brand-zone,.aside.is-collapsed .brand-zone{height:56px;justify-content:flex-start;padding:0 16px}.brand-copy,.aside.is-collapsed .brand-copy{display:block}.brand-caption{display:none}.collapse-toggle{display:none}.menu,.aside.is-collapsed .menu{display:flex;gap:4px;overflow-x:auto;padding:7px 10px;border-top:1px solid rgba(255,255,255,.04)}.nav-section-title,.aside.is-collapsed .nav-section-title{display:none}.menu :deep(.el-menu-item),.aside.is-collapsed .menu :deep(.el-menu-item){width:auto;min-width:48px;flex:0 0 auto;margin:0;padding:0 12px!important}.menu :deep(.el-menu-item)::before{left:10px;right:10px;top:auto;bottom:-7px;width:auto;height:3px;border-radius:3px 3px 0 0}.nav-label,.aside.is-collapsed .nav-label{display:inline;white-space:nowrap;font-size:12px}.nav-feature,.aside-foot{display:none}.workspace{min-height:0}.header{height:52px;padding:0 14px}.header-kicker,.user-name{display:none}.header-title{font-size:12px}.user-zone{gap:6px}.user-avatar{width:28px;height:28px}}
@media(max-width:480px){.brand-zone{display:none}.menu{padding-top:8px}.menu :deep(.el-menu-item){padding:0 10px!important}.nav-label,.aside.is-collapsed .nav-label{display:none}.nav-icon{width:19px;height:19px}.header-context{display:none}.header{justify-content:flex-end}}
</style>
