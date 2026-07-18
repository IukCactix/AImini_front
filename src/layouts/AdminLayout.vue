<template>
  <el-container class="shell">
    <el-aside width="240px" class="aside">
      <div class="brand">FlowPilot 管理端</div>
      <el-menu router :default-active="$route.path" class="menu">
        <el-menu-item index="/admin/users">A-001 用户与权限</el-menu-item>
        <el-menu-item index="/admin/agents">A-002 Agent 配置</el-menu-item>
        <el-menu-item index="/admin/traces">A-003 全链路日志</el-menu-item>
        <el-menu-item index="/admin/notifications">A-004 通知渠道</el-menu-item>
        <el-menu-item index="/admin/metrics">A-005 效果评估</el-menu-item>
        <el-menu-item index="/calendar">返回用户端</el-menu-item>
      </el-menu>
    </el-aside>
    <el-container><el-header class="header"><span>{{ auth.user?.display_name }}</span><el-tag>{{ roleName[auth.user?.role || 'USER'] }}</el-tag></el-header><el-main class="main"><router-view /></el-main></el-container>
  </el-container>
</template>
<script setup lang="ts">import { useAuthStore } from '@/stores/auth'; import { roleName } from '@/utils/format'; const auth=useAuthStore();</script>
<style scoped>.shell{height:100%}.aside{background:#111827}.brand{height:64px;display:flex;align-items:center;padding:0 22px;color:#fff;font-weight:700;font-size:19px}.menu{background:transparent;border:0}.menu :deep(.el-menu-item){color:#d1d5db}.menu :deep(.el-menu-item.is-active){background:#1f2937;color:#60a5fa}.header{background:#fff;border-bottom:1px solid #eaecf0;display:flex;justify-content:flex-end;align-items:center;gap:10px}.main{padding:0;background:#f5f7fa}</style>
