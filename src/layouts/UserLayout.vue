<template>
  <el-container class="shell">
    <el-aside width="230px" class="aside">
      <div class="brand">FlowPilot</div>
      <el-menu router :default-active="$route.path" class="menu">
        <el-menu-item index="/goal">U-001 新增目标</el-menu-item>
        <el-menu-item index="/calendar">U-004 日程看板</el-menu-item>
        <el-menu-item index="/progress">U-005 进度追踪</el-menu-item>
        <el-menu-item index="/query">U-006 对话查询</el-menu-item>
        <el-menu-item index="/reminders">U-007 提醒通知</el-menu-item>
        <el-menu-item index="/reports">U-008 自动复盘</el-menu-item>
        <el-menu-item index="/profile">U-009 个人中心</el-menu-item>
        <el-menu-item v-if="auth.isAdmin" index="/admin/metrics">管理后台</el-menu-item>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header class="header">
        <span class="muted">AI 日程协同助手</span>
        <div class="flex center gap-12">
          <el-tag>{{ roleName[auth.user?.role || 'USER'] }}</el-tag>
          <span>{{ auth.user?.display_name }}</span>
          <el-button link @click="logout">退出</el-button>
        </div>
      </el-header>
      <el-main class="main"><router-view /></el-main>
    </el-container>
  </el-container>
</template>
<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { roleName } from '@/utils/format'
const auth = useAuthStore(); const router = useRouter()
async function logout(){ await auth.logout(); router.replace('/login') }
</script>
<style scoped>.shell{height:100%}.aside{background:#0f2747;color:#fff}.brand{height:64px;display:flex;align-items:center;padding:0 24px;font-size:24px;font-weight:750}.menu{border:0;background:transparent}.menu :deep(.el-menu-item){color:#d0d5dd}.menu :deep(.el-menu-item.is-active){background:#1f4e82;color:#fff}.header{display:flex;align-items:center;justify-content:space-between;background:#fff;border-bottom:1px solid #eaecf0}.main{padding:0;background:#f5f7fa}</style>
