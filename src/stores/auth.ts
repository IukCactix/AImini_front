import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { authApi } from '@/api/auth'
import { tokenStore } from '@/api/http'
import type { CurrentUser, RegisterRequest } from '@/types'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<CurrentUser | null>(null)
  const loading = ref(false)
  const initialized = ref(false)

  const authenticated = computed(() => !!user.value && !!tokenStore.access())
  const isAdmin = computed(() => user.value?.role === 'ADMIN' || user.value?.role === 'SUPER_ADMIN')
  const isSuperAdmin = computed(() => user.value?.role === 'SUPER_ADMIN')

  async function login(username: string, password: string) {
    loading.value = true
    try {
      const data = await authApi.login({ username, password })
      tokenStore.set(data.access_token, data.refresh_token)
      user.value = data.user
      initialized.value = true
      return data.user
    } finally { loading.value = false }
  }

  async function register(body: RegisterRequest) {
    loading.value = true
    try {
      const data = await authApi.register(body)
      tokenStore.set(data.access_token, data.refresh_token)
      user.value = data.user
      initialized.value = true
      return data.user
    } finally { loading.value = false }
  }

  async function loginByWechat(challengeId: string, verifyCode: string) {
    loading.value = true
    try {
      const data = await authApi.verifyWechatChallenge(challengeId, verifyCode)
      tokenStore.set(data.access_token, data.refresh_token)
      user.value = data.user
      initialized.value = true
      return data.user
    } finally { loading.value = false }
  }

  async function loadMe() {
    if (!tokenStore.access()) {
      user.value = null
      initialized.value = true
      return null
    }
    try {
      user.value = await authApi.me()
      return user.value
    } catch {
      tokenStore.clear()
      user.value = null
      return null
    } finally { initialized.value = true }
  }

  async function logout() {
    try { await authApi.logout() } catch { /* 本地仍需清理登录态 */ }
    tokenStore.clear()
    user.value = null
    initialized.value = true
  }

  return { user, loading, initialized, authenticated, isAdmin, isSuperAdmin, login, register, loginByWechat, loadMe, logout }
})
