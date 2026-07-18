import { request } from './http'
import type { UserPreferences, UserProfile } from '@/types'
export const userApi = {
  profile:()=>request<UserProfile>({method:'GET',url:'/user/profile'}),
  updateProfile:(body:Partial<Pick<UserProfile,'display_name'|'avatar_url'|'timezone'>>)=>request<UserProfile>({method:'PATCH',url:'/user/profile',data:body}),
  preferences:()=>request<UserPreferences>({method:'GET',url:'/user/preferences'}),
  updatePreferences:(body:UserPreferences)=>request<UserPreferences>({method:'PUT',url:'/user/preferences',data:body}),
}
