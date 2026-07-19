<template>
  <el-container class="shell admin-shell">
    <el-aside :width="asideWidth" class="aside" :class="{ 'is-collapsed': collapsed }">
      <div class="brand-zone">
        <div class="brand-mark" aria-hidden="true"></div>
        <div class="brand-copy"><div class="brand-name">FlowPilot</div><div class="admin-badge">管理端</div></div>
        <button class="collapse-toggle" type="button" :aria-label="collapsed ? '展开侧边栏' : '收起侧边栏'" :title="collapsed ? '展开侧边栏' : '收起侧边栏'" @click="collapsed = !collapsed"><span aria-hidden="true">{{ collapsed ? '›' : '‹' }}</span></button>
      </div>
      <el-menu router :default-active="$route.path" class="menu" :collapse="collapsed" :collapse-transition="false">
        <div class="nav-section-title">系统治理</div>
        <el-menu-item index="/admin/users" title="用户与权限"><svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0M17 10l3 1.5v2.8c0 2.2-1.2 3.8-3 4.7-1.8-.9-3-2.5-3-4.7v-2.8L17 10Z"/></svg><span class="nav-label">用户与权限</span><span class="nav-feature">A-001</span></el-menu-item>
        <el-menu-item index="/admin/agents" title="Agent 配置"><svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="13" rx="3"/><path d="M9 6V3M15 6V3M8 12h.01M16 12h.01M9 16h6"/></svg><span class="nav-label">Agent 配置</span><span class="nav-feature">A-002</span></el-menu-item>
        <el-menu-item index="/admin/traces" title="全链路日志"><svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 6h5a3 3 0 0 1 3 3v6a3 3 0 0 0 3 3M9 12H4M9 16H4"/></svg><span class="nav-label">全链路日志</span><span class="nav-feature">A-003</span></el-menu-item>
        <el-menu-item index="/admin/notifications" title="通知渠道"><svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></svg><span class="nav-label">通知渠道</span><span class="nav-feature">A-004</span></el-menu-item>
        <el-menu-item index="/admin/metrics" title="效果评估"><svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20V7"/><path d="m4 7 6-4 6 6 6-5"/></svg><span class="nav-label">效果评估</span><span class="nav-feature">A-005</span></el-menu-item>
        <div class="nav-section-title nav-section-title--return">工作空间</div>
        <el-menu-item index="/calendar" title="返回用户端"><svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 7 5 12l5 5M5 12h14"/></svg><span class="nav-label">返回用户端</span></el-menu-item>
      </el-menu>
      <div class="aside-foot"><span class="shield">✓</span><div><strong>高风险操作受控</strong><small>权限与审计以后端为准</small></div></div>
    </el-aside>
    <el-container class="workspace">
      <el-header class="header">
        <div class="header-context"><span class="admin-context">ADMIN CONTROL</span><span>配置、审计与效果评估</span></div>
        <div class="user-zone">
          <el-dropdown trigger="click" placement="bottom-end" @command="handleAvatarCommand">
            <button class="avatar-trigger" type="button" aria-label="打开用户菜单"><span class="user-avatar">{{ auth.user?.display_name?.slice(0,1) || 'A' }}</span></button>
            <template #dropdown><el-dropdown-menu><el-dropdown-item command="profile">个人中心</el-dropdown-item><el-dropdown-item command="logout" divided>退出登录</el-dropdown-item></el-dropdown-menu></template>
          </el-dropdown>
          <span>{{ auth.user?.display_name }}</span><el-tag size="small">{{ roleName[auth.user?.role || 'USER'] }}</el-tag>
        </div>
      </el-header>
      <el-main class="main"><router-view /></el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { roleName } from '@/utils/format'

const auth = useAuthStore()
const router = useRouter()
const collapsed = ref(false)
const asideWidth = computed(() => collapsed.value ? '72px' : '240px')
async function handleAvatarCommand(command: string) {
  if (command === 'profile') await router.push('/profile')
  else if (command === 'logout') { await auth.logout(); await router.replace('/login') }
}
</script>

<style scoped>
.shell{min-height:100vh;height:100%;background:var(--fp-color-canvas)}.aside{position:relative;display:flex;flex-direction:column;overflow:hidden;background:var(--fp-color-sidebar-deep);color:#d7dfeb;transition:width var(--fp-duration-slow) var(--fp-ease)}.aside::before{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(150deg,rgba(91,130,229,.08),transparent 42%)}
.brand-zone{position:relative;z-index:2;height:78px;display:flex;align-items:center;gap:12px;padding:0 14px 0 20px;border-bottom:1px solid rgba(255,255,255,.08)}.brand-copy{min-width:0;flex:1}.brand-name{color:#fff;font-size:18px;font-weight:760;letter-spacing:-.02em}.admin-badge{display:inline-flex;margin-top:2px;padding:2px 6px;border:1px solid rgba(155,182,243,.25);border-radius:999px;color:#9fb4d4;font-size:9px;font-weight:750;letter-spacing:.08em}
.collapse-toggle{display:grid;place-items:center;width:28px;height:28px;flex:0 0 auto;border:1px solid rgba(155,182,243,.22);border-radius:8px;color:#aebbd0;background:rgba(255,255,255,.04);cursor:pointer}.collapse-toggle:hover,.collapse-toggle:focus-visible{color:#fff;border-color:rgba(155,182,243,.5);background:rgba(91,130,229,.18)}.collapse-toggle:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(91,130,229,.24)}.collapse-toggle span{font-size:22px;line-height:1;transform:translateY(-1px)}
.menu{position:relative;z-index:1;flex:1;overflow-y:auto;border:0;background:transparent;padding:15px 10px}.menu:not(.el-menu--collapse){width:auto}.nav-section-title{padding:13px 12px 7px;color:#76869e;font-size:10px;font-weight:750;letter-spacing:.12em;text-transform:uppercase}.nav-section-title--return{margin-top:10px;padding-top:18px;border-top:1px solid rgba(255,255,255,.08)}
.menu :deep(.el-menu-item){position:relative;height:44px;margin:2px 0;padding:0 11px!important;border-radius:8px;color:#b9c5d7;gap:10px}.menu :deep(.el-menu-item)::after{content:"";position:absolute;right:-10px;top:8px;bottom:8px;width:3px;border-radius:3px 0 0 3px;background:transparent}.menu :deep(.el-menu-item:hover){background:rgba(255,255,255,.055);color:#fff}.menu :deep(.el-menu-item.is-active){background:#202d43;color:#fff}.menu :deep(.el-menu-item.is-active)::after{background:#7f9feb}
.nav-icon{width:18px;height:18px;flex:0 0 auto;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.menu :deep(.el-menu-item.is-active) .nav-icon{color:#c7d5f7}.nav-label{flex:1;font-size:13px;font-weight:600}.nav-feature{color:#687993;font-family:var(--fp-font-mono);font-size:9px}
.aside-foot{position:relative;z-index:1;display:flex;align-items:center;gap:10px;margin:0 12px 14px;padding:11px 12px;border:1px solid rgba(255,255,255,.08);border-radius:10px;background:rgba(255,255,255,.03)}.shield{display:grid;place-items:center;width:26px;height:26px;border-radius:8px;background:rgba(89,199,159,.1);color:#6fd0ad;font-weight:800}.aside-foot strong,.aside-foot small{display:block}.aside-foot strong{font-size:11px}.aside-foot small{margin-top:1px;color:#74849b;font-size:9px}
.aside.is-collapsed .brand-zone{justify-content:center;padding:0}.aside.is-collapsed .brand-copy,.aside.is-collapsed .nav-section-title,.aside.is-collapsed .nav-label,.aside.is-collapsed .nav-feature,.aside.is-collapsed .aside-foot{display:none}.aside.is-collapsed .collapse-toggle{position:absolute;right:4px;bottom:4px;width:22px;height:22px;border-radius:7px}.aside.is-collapsed .collapse-toggle span{font-size:18px}.aside.is-collapsed .menu{padding-inline:8px}.aside.is-collapsed .menu :deep(.el-menu-item){justify-content:center;padding:0!important}.aside.is-collapsed .menu :deep(.el-menu-item)::after{right:-8px}.aside.is-collapsed .nav-icon{width:20px;height:20px}
.workspace{min-width:0}.header{height:var(--fp-header-height);display:flex;align-items:center;justify-content:space-between;gap:20px;padding:0 25px;border-bottom:1px solid var(--fp-color-border);background:rgba(255,255,255,.96)}.header-context,.user-zone{display:flex;align-items:center;gap:10px}.avatar-trigger{display:grid;place-items:center;padding:0;border:0;background:transparent;cursor:pointer}.header-context{color:var(--fp-color-text-muted);font-size:12px}.user-zone{color:var(--fp-color-text-strong);font-size:13px;font-weight:600}.user-avatar{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;background:#e8edf5;color:#344054;font-weight:750}.main{min-width:0;padding:0;background:var(--fp-color-canvas);overflow:auto}
@media(max-width:900px) and (min-width:768px){.aside{width:72px!important}.brand-zone{justify-content:center;padding:0}.brand-copy,.nav-section-title,.nav-label,.nav-feature,.aside-foot{display:none}.collapse-toggle{position:absolute;right:4px;bottom:4px;width:22px;height:22px}.menu{padding-inline:8px}.menu :deep(.el-menu-item){justify-content:center;padding:0!important}.menu :deep(.el-menu-item)::after{right:-8px}.nav-icon{width:20px;height:20px}}
@media(max-width:767px){.shell{display:flex;flex-direction:column}.aside,.aside.is-collapsed{width:100%!important;height:auto!important}.brand-zone,.aside.is-collapsed .brand-zone{height:56px;justify-content:flex-start;padding:0 16px}.brand-copy,.aside.is-collapsed .brand-copy{display:block}.collapse-toggle{display:none}.menu,.aside.is-collapsed .menu{display:flex;overflow-x:auto;gap:4px;padding:7px 10px}.nav-section-title,.aside.is-collapsed .nav-section-title{display:none}.menu :deep(.el-menu-item),.aside.is-collapsed .menu :deep(.el-menu-item){flex:0 0 auto;width:auto;padding:0 11px!important}.menu :deep(.el-menu-item)::after{left:9px;right:9px;top:auto;bottom:-7px;width:auto;height:3px}.nav-label,.aside.is-collapsed .nav-label{display:inline;white-space:nowrap;font-size:12px}.nav-feature,.aside-foot{display:none}.header{height:52px;padding:0 14px}.header-context>span:last-child,.user-zone>span{display:none}}
@media(max-width:480px){.brand-zone{display:none}.nav-label,.aside.is-collapsed .nav-label{display:none}.menu :deep(.el-menu-item){padding:0 9px!important}.header-context{display:none}.header{justify-content:flex-end}}
</style>
