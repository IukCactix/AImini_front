<template>
  <el-container class="shell admin-shell">
    <el-aside :width="asideWidth" class="aside" :class="{ 'is-collapsed': collapsed }">
      <div class="admin-grid"></div>
      <div class="brand-zone">
        <div class="brand-mark" aria-hidden="true"></div>
        <div class="brand-copy">
          <div class="brand-name">FlowPilot</div>
          <div class="admin-badge"><span></span> 管理控制台</div>
        </div>
        <button class="collapse-toggle" type="button" :aria-label="collapsed ? '展开侧边栏' : '收起侧边栏'" :title="collapsed ? '展开侧边栏' : '收起侧边栏'" @click="collapsed = !collapsed">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="collapsed ? 'm9 6 6 6-6 6' : 'm15 6-6 6 6 6'" /></svg>
        </button>
      </div>

      <div class="governance-card">
        <div class="governance-card__shield">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6.5v5.2c0 4.7 2.9 7.6 7 9.3 4.1-1.7 7-4.6 7-9.3V6.5L12 3Z"/><path d="m9 12 2 2 4-4"/></svg>
        </div>
        <div><strong>治理策略已启用</strong><small>权限 · 审计 · 敏感配置保护</small></div>
      </div>

      <el-menu router :default-active="$route.path" class="menu" :collapse="collapsed" :collapse-transition="false">
        <div class="nav-section-title">系统治理</div>
        <el-menu-item index="/admin/users" title="用户与权限"><svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0M17 10l3 1.5v2.8c0 2.2-1.2 3.8-3 4.7-1.8-.9-3-2.5-3-4.7v-2.8L17 10Z"/></svg><span class="nav-label">用户与权限</span></el-menu-item>
        <el-menu-item index="/admin/agents" title="Agent 配置"><svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="13" rx="3"/><path d="M9 6V3M15 6V3M8 12h.01M16 12h.01M9 16h6"/></svg><span class="nav-label">Agent 配置</span></el-menu-item>
        <el-menu-item index="/admin/traces" title="全链路日志"><svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 6h5a3 3 0 0 1 3 3v6a3 3 0 0 0 3 3M9 12H4M9 16H4"/></svg><span class="nav-label">全链路日志</span></el-menu-item>
        <el-menu-item index="/admin/notifications" title="通知渠道"><svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></svg><span class="nav-label">通知渠道</span></el-menu-item>
        <el-menu-item index="/admin/metrics" title="效果评估"><svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20V7"/><path d="m4 7 6-4 6 6 6-5"/></svg><span class="nav-label">效果评估</span></el-menu-item>
        <div class="nav-section-title nav-section-title--return">工作空间</div>
        <el-menu-item index="/calendar" title="返回用户端"><svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 7 5 12l5 5M5 12h14"/></svg><span class="nav-label">返回用户端</span><span class="return-arrow">↗</span></el-menu-item>
      </el-menu>

      <div class="aside-foot"><span class="shield">✓</span><div><strong>高风险操作受控</strong><small>后端权限与审计规则未改变</small></div></div>
    </el-aside>

    <el-container class="workspace">
      <el-header class="header">
        <div class="header-context">
          <span class="admin-context">ADMIN CONTROL</span>
          <div><strong>{{ currentSection }}</strong><small>配置、审计与效果评估</small></div>
        </div>
        <div class="header-security"><span></span>安全策略运行中</div>
        <div class="user-zone">
          <el-dropdown trigger="click" placement="bottom-end" @command="handleAvatarCommand">
            <button class="avatar-trigger" type="button" aria-label="打开用户菜单">
              <span class="user-avatar">{{ auth.user?.display_name?.slice(0,1) || 'A' }}</span>
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="profile">个人中心</el-dropdown-item>
                <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
          <div class="user-copy"><span>{{ auth.user?.display_name }}</span><small>管理员工作区</small></div>
          <el-tag size="small">{{ roleName[auth.user?.role || 'USER'] }}</el-tag>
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
const asideWidth = computed(() => collapsed.value ? '78px' : '254px')
const currentSection = computed(() => {
  if (route.path.includes('/users')) return '用户与权限治理'
  if (route.path.includes('/agents')) return 'Agent 配置中心'
  if (route.path.includes('/traces')) return '全链路可观测性'
  if (route.path.includes('/notifications')) return '通知渠道与模板'
  return '效果评估与指标洞察'
})
async function handleAvatarCommand(command:string) {
  if (command === 'profile') await router.push('/profile')
  else if (command === 'logout') {
    await auth.logout()
    await router.replace('/login')
  }
}
</script>

<style scoped>
.shell{min-height:100vh;height:100%;background:var(--fp-color-canvas)}
.aside{position:relative;display:flex;flex-direction:column;overflow:hidden;background:linear-gradient(180deg,#0b1020,#0b1124 58%,#080d1b);color:#d7dfeb;transition:width var(--fp-duration-slow) var(--fp-ease);box-shadow:10px 0 34px rgba(10,15,32,.09)}
.admin-grid{position:absolute;inset:0;pointer-events:none;opacity:.08;background-image:linear-gradient(rgba(255,255,255,.24) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.24) 1px,transparent 1px);background-size:44px 44px;mask-image:linear-gradient(to bottom,#000,transparent 72%)}
.brand-zone{position:relative;z-index:2;height:82px;display:flex;align-items:center;gap:12px;padding:0 15px 0 20px;border-bottom:1px solid rgba(255,255,255,.075)}.brand-copy{min-width:0;flex:1}.brand-name{color:#fff;font-size:19px;font-weight:790;letter-spacing:-.03em}.admin-badge{display:inline-flex;align-items:center;gap:5px;margin-top:2px;color:#8f9bb5;font-size:9px;font-weight:720;letter-spacing:.06em}.admin-badge span{width:6px;height:6px;border-radius:50%;background:#7f82ff;box-shadow:0 0 0 4px rgba(127,130,255,.08)}
.brand-mark{position:relative;display:grid;place-items:center;width:39px;height:39px;flex:0 0 auto;border:1px solid rgba(255,255,255,.19);border-radius:13px;background:linear-gradient(145deg,rgba(255,255,255,.14),rgba(255,255,255,.03));box-shadow:inset 0 1px rgba(255,255,255,.12),0 13px 24px rgba(2,5,15,.28)}.brand-mark::before{content:"";width:18px;height:18px;border:2px solid #c0c2ff;border-left-color:transparent;border-radius:50%;transform:rotate(-35deg)}.brand-mark::after{content:"";position:absolute;width:6px;height:6px;border-radius:50%;background:#6de1d7;transform:translate(9px,-8px);box-shadow:-16px 16px 0 #9fa2ff}
.collapse-toggle{display:grid;place-items:center;width:30px;height:30px;flex:0 0 auto;border:1px solid rgba(187,190,255,.17);border-radius:10px;color:#929eb7;background:rgba(255,255,255,.03);cursor:pointer}.collapse-toggle:hover,.collapse-toggle:focus-visible{color:#fff;border-color:rgba(187,190,255,.4);background:rgba(116,118,238,.16)}.collapse-toggle:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(116,118,238,.22)}.collapse-toggle svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.governance-card{position:relative;z-index:2;display:flex;align-items:center;gap:10px;margin:15px 12px 2px;padding:12px;border:1px solid rgba(126,130,255,.14);border-radius:14px;background:linear-gradient(135deg,rgba(126,130,255,.1),rgba(32,185,194,.035))}.governance-card__shield{display:grid;place-items:center;width:34px;height:34px;flex:0 0 auto;border-radius:11px;background:rgba(126,130,255,.13);color:#b9bcff}.governance-card__shield svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.governance-card strong,.governance-card small{display:block}.governance-card strong{color:#e2e6f3;font-size:10px}.governance-card small{margin-top:2px;color:#6f7c96;font-size:8px}
.menu{position:relative;z-index:2;flex:1;overflow-y:auto;border:0;background:transparent;padding:12px 10px}.menu:not(.el-menu--collapse){width:auto}.nav-section-title{display:flex;align-items:center;gap:8px;padding:14px 12px 7px;color:#65728b;font-size:9px;font-weight:780;letter-spacing:.13em;text-transform:uppercase}.nav-section-title::after{content:"";height:1px;flex:1;background:linear-gradient(90deg,rgba(255,255,255,.09),transparent)}.nav-section-title--return{margin-top:9px;padding-top:18px;border-top:1px solid rgba(255,255,255,.065)}
.menu :deep(.el-menu-item){position:relative;height:45px;margin:3px 0;padding:0 12px!important;border:1px solid transparent;border-radius:11px;color:#a9b4ca;gap:11px;transition:all var(--fp-duration-fast)}.menu :deep(.el-menu-item)::after{content:"";position:absolute;right:-10px;top:10px;bottom:10px;width:3px;border-radius:3px 0 0 3px;background:transparent}.menu :deep(.el-menu-item:hover){border-color:rgba(255,255,255,.05);background:rgba(255,255,255,.05);color:#fff;transform:translateX(2px)}.menu :deep(.el-menu-item.is-active){border-color:rgba(167,170,255,.12);background:linear-gradient(90deg,rgba(126,130,255,.08),rgba(126,130,255,.2));color:#fff}.menu :deep(.el-menu-item.is-active)::after{background:linear-gradient(180deg,#9fa2ff,#6de1d7);box-shadow:0 0 12px rgba(159,162,255,.38)}
.nav-icon{width:19px;height:19px;flex:0 0 auto;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.menu :deep(.el-menu-item.is-active) .nav-icon{color:#c5c7ff}.nav-label{flex:1;font-size:13px;font-weight:630}.nav-feature{color:#56647d;font-family:var(--fp-font-mono);font-size:8px}.return-arrow{color:#6de1d7}
.aside-foot{position:relative;z-index:2;display:flex;align-items:center;gap:10px;margin:0 12px 14px;padding:12px;border:1px solid rgba(255,255,255,.07);border-radius:13px;background:rgba(255,255,255,.025)}.shield{display:grid;place-items:center;width:29px;height:29px;border-radius:10px;background:rgba(32,185,194,.09);color:#6de1d7;font-weight:800}.aside-foot strong,.aside-foot small{display:block}.aside-foot strong{font-size:10px;color:#d0d6e5}.aside-foot small{margin-top:2px;color:#66738c;font-size:8px}
.aside.is-collapsed .brand-zone{justify-content:center;padding:0}.aside.is-collapsed .brand-copy,.aside.is-collapsed .nav-section-title,.aside.is-collapsed .nav-label,.aside.is-collapsed .nav-feature,.aside.is-collapsed .aside-foot,.aside.is-collapsed .governance-card{display:none}.aside.is-collapsed .collapse-toggle{position:absolute;right:4px;bottom:4px;z-index:4;display:grid;width:23px;height:23px;border-radius:7px;background:rgba(255,255,255,.09);color:#fff}.aside.is-collapsed .menu{padding:16px 9px}.aside.is-collapsed .menu :deep(.el-menu-item){justify-content:center;padding:0!important}.aside.is-collapsed .menu :deep(.el-menu-item)::after{right:-9px}.aside.is-collapsed .nav-icon{width:20px;height:20px}
.workspace{min-width:0}.header{position:relative;z-index:10;height:var(--fp-header-height);display:grid;grid-template-columns:minmax(260px,1fr) auto minmax(220px,1fr);align-items:center;gap:20px;padding:0 27px;border-bottom:1px solid rgba(220,224,234,.92);background:rgba(255,255,255,.84);box-shadow:0 5px 20px rgba(24,31,58,.035);backdrop-filter:blur(18px)}.header-context,.user-zone{display:flex;align-items:center;gap:11px}.header-context>div{display:flex;flex-direction:column}.header-context strong{color:var(--fp-color-text-strong);font-size:12px}.header-context small{margin-top:2px;color:var(--fp-color-text-muted);font-size:9px}.header-security{display:flex;align-items:center;gap:8px;padding:7px 11px;border:1px solid #dfe8e8;border-radius:999px;background:#f4fbfb;color:var(--fp-color-accent-700);font-size:10px;font-weight:650}.header-security span{width:7px;height:7px;border-radius:50%;background:var(--fp-color-accent-500);box-shadow:0 0 0 4px rgba(32,185,194,.09)}.user-zone{justify-content:flex-end;color:var(--fp-color-text-strong);font-size:12px;font-weight:650}.avatar-trigger{display:grid;place-items:center;padding:0;border:0;border-radius:12px;background:transparent;cursor:pointer}.avatar-trigger:focus-visible{outline:3px solid rgba(126,130,255,.2);outline-offset:3px}.user-avatar{display:grid;place-items:center;width:34px;height:34px;border-radius:12px;background:linear-gradient(145deg,#343b5e,#596184);color:#fff;font-weight:760;box-shadow:0 8px 18px rgba(45,53,84,.16)}.user-copy{display:flex;flex-direction:column}.user-copy small{margin-top:1px;color:var(--fp-color-text-muted);font-size:8px;font-weight:500}.main{min-width:0;padding:0;background:transparent;overflow:auto}
@media(max-width:1080px){.header{grid-template-columns:minmax(240px,1fr) auto}.header-security{display:none}}
@media(max-width:900px) and (min-width:768px){.aside{width:78px!important}.brand-zone{justify-content:center;padding:0}.brand-copy,.nav-section-title,.nav-label,.nav-feature,.aside-foot,.governance-card{display:none}.collapse-toggle{position:absolute;right:4px;bottom:4px;width:23px;height:23px}.menu{padding:16px 9px}.menu :deep(.el-menu-item){justify-content:center;padding:0!important}.menu :deep(.el-menu-item)::after{right:-9px}.nav-icon{width:20px;height:20px}}
@media(max-width:767px){.shell{display:flex;flex-direction:column}.aside,.aside.is-collapsed{width:100%!important;height:auto!important}.admin-grid,.governance-card{display:none}.brand-zone,.aside.is-collapsed .brand-zone{height:58px;justify-content:flex-start;padding:0 16px}.brand-copy,.aside.is-collapsed .brand-copy{display:block}.collapse-toggle{display:none}.menu,.aside.is-collapsed .menu{display:flex;overflow-x:auto;gap:5px;padding:7px 10px}.nav-section-title,.aside.is-collapsed .nav-section-title{display:none}.menu :deep(.el-menu-item),.aside.is-collapsed .menu :deep(.el-menu-item){flex:0 0 auto;width:auto;padding:0 12px!important}.menu :deep(.el-menu-item):hover{transform:none}.menu :deep(.el-menu-item)::after{left:9px;right:9px;top:auto;bottom:-7px;width:auto;height:3px}.nav-label,.aside.is-collapsed .nav-label{display:inline;white-space:nowrap;font-size:12px}.nav-feature,.aside-foot{display:none}.header{height:56px;grid-template-columns:1fr auto;padding:0 14px}.header-context>div,.user-copy{display:none}.user-zone>span{display:none}}
@media(max-width:480px){.brand-zone{display:none}.nav-label,.aside.is-collapsed .nav-label{display:none}.menu :deep(.el-menu-item){padding:0 10px!important}.header-context{display:none}.header{grid-template-columns:1fr;justify-items:end}}
</style>
