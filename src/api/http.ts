import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'
import { createClientId } from '@/utils/client-id'
import type { ApiEnvelope, ApiErrorEnvelope } from '@/types'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'
const ACCESS_KEY = 'flowpilot_access_token'
const REFRESH_KEY = 'flowpilot_refresh_token'

export const http = axios.create({
  baseURL: BASE_URL,
  timeout: Number(import.meta.env.VITE_HTTP_TIMEOUT || 20000),
  headers: { 'Content-Type': 'application/json' },
})

export const tokenStore = {
  access: () => sessionStorage.getItem(ACCESS_KEY) || '',
  refresh: () => sessionStorage.getItem(REFRESH_KEY) || '',
  set(access: string, refresh?: string) {
    sessionStorage.setItem(ACCESS_KEY, access)
    if (refresh) sessionStorage.setItem(REFRESH_KEY, refresh)
  },
  clear() {
    sessionStorage.removeItem(ACCESS_KEY)
    sessionStorage.removeItem(REFRESH_KEY)
  },
}

let refreshing: Promise<string> | null = null

async function refreshAccessToken(): Promise<string> {
  const refreshToken = tokenStore.refresh()
  if (!refreshToken) throw new Error('缺少刷新令牌')
  const response = await axios.post<ApiEnvelope<{ access_token: string; refresh_token?: string }>>(
    `${BASE_URL}/auth/refresh`,
    { refresh_token: refreshToken },
    { timeout: 15000 },
  )
  tokenStore.set(response.data.data.access_token, response.data.data.refresh_token)
  return response.data.data.access_token
}

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStore.access()
  if (token) config.headers.Authorization = `Bearer ${token}`
  if (!config.headers['X-Request-Id']) config.headers['X-Request-Id'] = createClientId()
  return config
})

http.interceptors.response.use(
  response => response,
  async (error: AxiosError<ApiErrorEnvelope>) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean; silent?: boolean }) | undefined
    if (error.response?.status === 401 && original && !original._retried && tokenStore.refresh()) {
      original._retried = true
      try {
        refreshing ||= refreshAccessToken().finally(() => { refreshing = null })
        const token = await refreshing
        original.headers.Authorization = `Bearer ${token}`
        return http.request(original)
      } catch {
        tokenStore.clear()
        if (!location.pathname.startsWith('/login')) location.assign(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`)
      }
    }
    const message = error.response?.data?.message || error.message || '网络请求失败'
    if (!original?.silent) ElMessage.error(message)
    return Promise.reject(error)
  },
)

export async function request<T>(config: AxiosRequestConfig & { silent?: boolean }): Promise<T> {
  const response = await http.request<ApiEnvelope<T> | undefined>(config)
  if (response.status === 204) return undefined as T
  const envelope = response.data as (ApiEnvelope<T> & { code?: string; message?: string }) | undefined
  if (envelope && typeof envelope === 'object' && 'code' in envelope && envelope.code !== 'OK') {
    throw new Error(envelope.message || `后端请求失败: ${envelope.code}`)
  }
  if (!response.data || typeof response.data !== 'object' || !('data' in response.data)) throw new Error('后端响应不符合统一 ApiEnvelope 结构')
  return response.data.data
}

export function idempotencyHeaders(key = createClientId()) {
  return { 'Idempotency-Key': key }
}

export function versionHeaders(version: number) {
  return { 'If-Match': `"${version}"` }
}

export async function downloadFile(config: AxiosRequestConfig, filename: string) {
  const response = await http.request<Blob>({ ...config, responseType: 'blob' })
  const url = URL.createObjectURL(response.data)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
