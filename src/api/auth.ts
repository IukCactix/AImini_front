import { request } from './http'
import type { CurrentUser, LoginData, RegisterRequest, WechatChallengeCreate, WechatChallengeState } from '@/types'
export const authApi = {
  login: (body: { username: string; password: string }) => request<LoginData>({ method: 'POST', url: '/auth/login', data: body }),
  register: (body: RegisterRequest) => request<LoginData>({ method: 'POST', url: '/auth/register', data: body }),
  refresh: (refresh_token: string) => request<Pick<LoginData, 'access_token' | 'expires_in' | 'refresh_token'>>({ method: 'POST', url: '/auth/refresh', data: { refresh_token } }),
  logout: () => request<void>({ method: 'POST', url: '/auth/logout' }),
  me: () => request<CurrentUser>({ method: 'GET', url: '/auth/me' }),
  changePassword: (body: { old_password: string; new_password: string }) => request<void>({ method: 'POST', url: '/auth/password', data: body }),
  createWechatChallenge: () => request<WechatChallengeCreate>({ method: 'POST', url: '/auth/wechat/challenges' }),
  getWechatChallenge: (id: string) => request<WechatChallengeState>({ method: 'GET', url: `/auth/wechat/challenges/${id}`, silent: true }),
  verifyWechatChallenge: (id: string, code: string) => request<LoginData>({ method: 'POST', url: `/auth/wechat/challenges/${id}/verify`, data: { code } }),
}
