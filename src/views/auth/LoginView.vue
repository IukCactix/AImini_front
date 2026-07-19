<template>
  <div class="login-page">
    <section class="login-story" aria-label="FlowPilot 产品介绍">
      <div class="brand-lockup"><span class="brand-mark" aria-hidden="true"></span><span>FlowPilot</span></div>
      <div class="login-story__copy">
        <div class="login-story__eyebrow">AI ACTION ROUTE</div>
        <h1>把目标变成一条<br>可确认的行动航线</h1>
        <p class="login-story__desc">AI 负责理解、拆解和建议时间，所有真正写入任务与日程的动作仍由你确认。</p>
        <div class="route-preview" aria-label="目标处理流程">
          <div class="route-preview__item"><span class="route-preview__dot"></span><span>描述目标</span></div>
          <div class="route-preview__item"><span class="route-preview__dot"></span><span>预览计划</span></div>
          <div class="route-preview__item"><span class="route-preview__dot"></span><span>确认执行</span></div>
        </div>
        <div class="login-intelligence" aria-label="智能日程编排示意">
          <div class="login-intelligence__head">
            <span>今日智能编排</span>
            <span class="login-intelligence__status">ENGINE READY</span>
          </div>
          <div class="login-intelligence__body">
            <div class="login-intelligence__date"><div><strong>AI</strong><span>TODAY</span></div></div>
            <div class="login-intelligence__timeline">
              <div class="login-intelligence__task">09:30 · 项目需求梳理</div>
              <div class="login-intelligence__task is-ai">AI 已预留 90 分钟深度工作时间</div>
              <div class="login-intelligence__task">16:00 · 计划确认与复盘</div>
            </div>
          </div>
        </div>
      </div>
      <div class="login-story__foot">时间优先 · 低噪音 · 每一步都有确认边界</div>
    </section>

    <main class="login-form-zone">
      <div class="login-card">
        <div class="login-card__brand"><span class="brand-mark" aria-hidden="true"></span><span>FlowPilot</span></div>
        <h2>{{ cardTitle }}</h2>
        <p class="muted">{{ cardDescription }}</p>

        <el-tabs v-model="tab" stretch>
          <el-tab-pane label="密码登录" name="password">
            <el-form label-position="top" @submit.prevent="submitPassword">
              <el-form-item label="用户名">
                <el-input v-model="loginForm.username" size="large" autocomplete="username" placeholder="请输入用户名" />
              </el-form-item>
              <el-form-item label="密码">
                <el-input
                  v-model="loginForm.password"
                  size="large"
                  type="password"
                  show-password
                  autocomplete="current-password"
                  placeholder="请输入密码"
                  @keyup.enter="submitPassword"
                />
              </el-form-item>
              <el-button class="full" size="large" type="primary" :loading="auth.loading" @click="submitPassword">
                登录 FlowPilot
              </el-button>
            </el-form>
          </el-tab-pane>

          <el-tab-pane label="注册账号" name="register">
            <el-form label-position="top" class="register-form" @submit.prevent="submitRegister">
              <el-form-item label="用户名" required>
                <el-input v-model="registerForm.username" maxlength="64" show-word-limit autocomplete="username" placeholder="1–64 个字符，全局唯一" />
              </el-form-item>
              <el-form-item label="展示名称" required>
                <el-input v-model="registerForm.display_name" maxlength="64" show-word-limit autocomplete="name" placeholder="例如：张三" />
              </el-form-item>
              <el-form-item label="邮箱（选填）">
                <el-input v-model="registerForm.email" maxlength="120" autocomplete="email" placeholder="name@example.com" />
              </el-form-item>
              <el-form-item label="时区">
                <el-select v-model="registerForm.timezone" class="full" filterable allow-create default-first-option>
                  <el-option label="中国标准时间（Asia/Shanghai）" value="Asia/Shanghai" />
                  <el-option label="美国东部时间（America/New_York）" value="America/New_York" />
                  <el-option label="美国西部时间（America/Los_Angeles）" value="America/Los_Angeles" />
                  <el-option label="英国时间（Europe/London）" value="Europe/London" />
                </el-select>
              </el-form-item>
              <el-form-item label="密码" required>
                <el-input v-model="registerForm.password" type="password" show-password maxlength="64" autocomplete="new-password" placeholder="8–64 个字符" />
              </el-form-item>
              <el-form-item label="确认密码" required>
                <el-input v-model="registerForm.confirm_password" type="password" show-password maxlength="64" autocomplete="new-password" placeholder="请再次输入密码" @keyup.enter="submitRegister" />
              </el-form-item>
              <el-button class="full" size="large" type="primary" :loading="auth.loading" @click="submitRegister">
                注册并进入 FlowPilot
              </el-button>
              <p class="register-note">注册账号固定为普通用户；注册成功后自动登录。</p>
            </el-form>
          </el-tab-pane>

          <el-tab-pane label="微信扫码" name="wechat">
            <div class="wechat-login-panel">
              <div class="qr-frame">
                <img :src="WECHAT_QR_IMAGE" alt="微信扫码登录二维码" />
              </div>
              <p class="muted wechat-state">{{ wechatStatusText }}</p>
              <el-input v-model="verifyCode" maxlength="6" placeholder="请输入公众号回复的 6 位验证码" aria-label="微信登录验证码" />
              <el-button
                class="full"
                type="primary"
                style="margin-top:12px"
                :loading="auth.loading || creatingChallenge"
                :disabled="!challenge"
                @click="verify"
              >
                验证并登录
              </el-button>
              <el-button v-if="challengeState?.status === 'EXPIRED' || challengeInitFailed" class="full wechat-retry" @click="createChallenge">
                重新初始化扫码登录
              </el-button>
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { authApi } from '@/api/auth'
import { useAuthStore } from '@/stores/auth'
import type { WechatChallengeCreate, WechatChallengeState } from '@/types'

const WECHAT_QR_IMAGE = '/images/wechat-login-qr.png'
const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const tab = ref<'password' | 'register' | 'wechat'>('password')
const loginForm = ref({ username: 'alice', password: '123456' })
const registerForm = ref({
  username: '',
  password: '',
  confirm_password: '',
  display_name: '',
  email: '',
  timezone: 'Asia/Shanghai',
})
const challenge = ref<WechatChallengeCreate | null>(null)
const challengeState = ref<WechatChallengeState | null>(null)
const verifyCode = ref('')
const creatingChallenge = ref(false)
const challengeInitFailed = ref(false)
let timer: number | undefined

const cardTitle = computed(() => tab.value === 'register' ? '创建账号' : tab.value === 'wechat' ? '微信扫码登录' : '欢迎回来')
const cardDescription = computed(() => {
  if (tab.value === 'register') return '填写账号信息，注册成功后直接进入你的工作区。'
  if (tab.value === 'wechat') return '使用微信扫描固定二维码，再完成当前扫码挑战验证。'
  return '登录后继续管理你的计划、日程与执行进度。'
})
const wechatStatusText = computed(() => {
  if (creatingChallenge.value) return '正在初始化扫码挑战…'
  if (challengeInitFailed.value) return '扫码挑战初始化失败，请重新尝试。'
  const status = challengeState.value?.status
  if (status === 'SCANNED') return '验证码已发送，请完成验证。'
  if (status === 'CONFIRMED') return '验证成功，正在进入工作区。'
  if (status === 'EXPIRED') return '本次扫码挑战已过期。'
  return challenge.value ? '请在测试号聊天窗口发送“验证码”。' : '正在准备扫码登录。'
})

function redirect() {
  router.replace(String(route.query.redirect || '/calendar'))
}

async function submitPassword() {
  if (!loginForm.value.username || !loginForm.value.password) return ElMessage.warning('请输入用户名和密码')
  await auth.login(loginForm.value.username.trim(), loginForm.value.password)
  redirect()
}

function validateRegister() {
  const value = registerForm.value
  const username = value.username.trim()
  const displayName = value.display_name.trim()
  const email = value.email.trim()
  if (!username || username.length > 64) return '用户名需为 1–64 个字符'
  if (!displayName || displayName.length > 64) return '展示名称需为 1–64 个字符'
  if (value.password.length < 8 || value.password.length > 64) return '密码需为 8–64 个字符'
  if (value.password !== value.confirm_password) return '两次输入的密码不一致'
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return '邮箱格式不正确'
  if (!value.timezone.trim()) return '请输入有效时区'
  return ''
}

async function submitRegister() {
  const error = validateRegister()
  if (error) return ElMessage.warning(error)
  const value = registerForm.value
  await auth.register({
    username: value.username.trim(),
    password: value.password,
    display_name: value.display_name.trim(),
    email: value.email.trim() || null,
    timezone: value.timezone.trim() || 'Asia/Shanghai',
  })
  ElMessage.success('注册成功，已自动登录')
  redirect()
}

function stopPolling() {
  if (timer !== undefined) window.clearInterval(timer)
  timer = undefined
}

async function createChallenge() {
  if (creatingChallenge.value) return
  creatingChallenge.value = true
  challengeInitFailed.value = false
  stopPolling()
  try {
    challenge.value = await authApi.createWechatChallenge()
    challengeState.value = { status: 'PENDING', expires_at: challenge.value.expires_at }
    timer = window.setInterval(poll, 1800)
  } catch {
    challenge.value = null
    challengeState.value = null
    challengeInitFailed.value = true
  } finally {
    creatingChallenge.value = false
  }
}

async function poll() {
  if (!challenge.value) return
  challengeState.value = await authApi.getWechatChallenge(challenge.value.challenge_id)
  if (['CONFIRMED', 'EXPIRED'].includes(challengeState.value.status)) stopPolling()
}

async function verify() {
  if (!challenge.value || verifyCode.value.length !== 6) return ElMessage.warning('请输入 6 位验证码')
  await auth.loginByWechat(challenge.value.challenge_id, verifyCode.value)
  redirect()
}

watch(tab, value => {
  if (value === 'wechat' && !challenge.value) void createChallenge()
  if (value !== 'wechat') stopPolling()
  if (value === 'wechat' && challenge.value && challengeState.value?.status === 'PENDING' && timer === undefined) {
    timer = window.setInterval(poll, 1800)
  }
})

onBeforeUnmount(stopPolling)
</script>
