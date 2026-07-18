<template>
  <div class="login-page"><div class="login-card">
    <div class="logo">FlowPilot</div><h2>AI 日程协同助手</h2><p class="muted">测试后端预置 3 个账号，可直接验证用户端与管理端。</p>
    <el-alert type="info" :closable="false" show-icon title="普通用户 alice / 管理员 admin / 超级管理员 root，密码均为 123456" style="margin-bottom:16px"/>
    <el-tabs v-model="tab">
      <el-tab-pane label="密码登录" name="password">
        <el-form @submit.prevent="submitPassword"><el-form-item><el-input v-model="form.username" size="large" placeholder="用户名"/></el-form-item><el-form-item><el-input v-model="form.password" size="large" type="password" show-password placeholder="密码" @keyup.enter="submitPassword"/></el-form-item><el-button class="full" size="large" type="primary" :loading="auth.loading" @click="submitPassword">登录</el-button></el-form>
      </el-tab-pane>
      <el-tab-pane label="微信扫码" name="wechat">
        <div v-if="challenge" style="text-align:center"><img :src="challenge.qr_code_url" alt="微信登录二维码" style="width:210px;height:210px;border:1px solid #eee"/><p>状态：{{ challengeState?.status || 'PENDING' }}</p><el-input v-model="verifyCode" maxlength="6" placeholder="测试服务验证码：123456"/><el-button class="full" type="primary" style="margin-top:12px" :loading="auth.loading" @click="verify">验证并登录</el-button></div>
        <el-button v-else class="full" type="primary" @click="createChallenge">生成微信登录二维码</el-button>
      </el-tab-pane>
    </el-tabs>
  </div></div>
</template>
<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { authApi } from '@/api/auth'
import { useAuthStore } from '@/stores/auth'
import type { WechatChallengeCreate, WechatChallengeState } from '@/types'
const auth=useAuthStore();const router=useRouter();const route=useRoute();const tab=ref('password');const form=ref({username:'alice',password:'123456'});const challenge=ref<WechatChallengeCreate|null>(null);const challengeState=ref<WechatChallengeState|null>(null);const verifyCode=ref('123456');let timer:number|undefined
function redirect(){router.replace(String(route.query.redirect||'/calendar'))}
async function submitPassword(){if(!form.value.username||!form.value.password)return ElMessage.warning('请输入用户名和密码');await auth.login(form.value.username,form.value.password);redirect()}
async function createChallenge(){challenge.value=await authApi.createWechatChallenge();challengeState.value={status:'PENDING',expires_at:challenge.value.expires_at};timer=window.setInterval(poll,1800)}
async function poll(){if(!challenge.value)return;challengeState.value=await authApi.getWechatChallenge(challenge.value.challenge_id);if(['CONFIRMED','EXPIRED'].includes(challengeState.value.status))window.clearInterval(timer)}
async function verify(){if(!challenge.value||verifyCode.value.length!==6)return ElMessage.warning('请输入 6 位验证码');await auth.loginByWechat(challenge.value.challenge_id,verifyCode.value);redirect()}
onBeforeUnmount(()=>window.clearInterval(timer))
</script>
