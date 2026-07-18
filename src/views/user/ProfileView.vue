<template>
  <div class="page">
    <div class="page-header"><div><div class="page-eyebrow">U-009 · SETTINGS</div><h1 class="page-title">个人中心</h1><p class="page-subtitle">管理个人资料、工作时间和通知偏好，保存后使用后端返回值更新界面。</p></div></div>

    <el-tabs>
      <el-tab-pane label="个人资料">
        <section class="panel"><div class="panel-header"><div><h3>基本资料</h3><p>手机号和邮箱为只读掩码信息。</p></div></div>
          <el-form v-if="profile" label-width="110px" style="max-width:680px">
            <el-form-item label="显示名称"><el-input v-model="profile.display_name"/></el-form-item>
            <el-form-item label="头像 URL"><el-input v-model="profile.avatar_url"/></el-form-item>
            <el-form-item label="手机号"><el-input :model-value="profile.phone_masked||'未绑定'" disabled/></el-form-item>
            <el-form-item label="邮箱"><el-input :model-value="profile.email_masked||'未绑定'" disabled/></el-form-item>
            <el-form-item label="时区"><el-input v-model="profile.timezone"/></el-form-item>
            <el-button type="primary" @click="saveProfile">保存资料</el-button>
          </el-form>
        </section>
      </el-tab-pane>

      <el-tab-pane label="工作偏好">
        <section class="panel"><div class="panel-header"><div><h3>工作时间与提醒</h3><p>用于计划展示和默认提醒设置，不改变任务本身的数据规则。</p></div></div>
          <el-form v-if="preferences" label-width="120px" style="max-width:700px">
            <el-form-item label="工作日"><el-checkbox-group v-model="preferences.work_days" class="workday-group"><el-checkbox v-for="d in 7" :key="d" :value="d">周{{['一','二','三','四','五','六','日'][d-1]}}</el-checkbox></el-checkbox-group></el-form-item>
            <el-form-item label="工作时间"><div class="flex center gap-8" style="flex-wrap:wrap"><el-time-select v-model="preferences.work_start_time" start="06:00" step="00:30" end="23:00"/><span class="muted">至</span><el-time-select v-model="preferences.work_end_time" start="06:00" step="00:30" end="23:30"/></div></el-form-item>
            <el-form-item label="默认提醒"><div class="flex center gap-8"><el-input-number v-model="preferences.default_lead_minutes" :min="5"/><span class="muted">分钟</span></div></el-form-item>
            <el-form-item label="偏好渠道"><el-checkbox-group v-model="preferences.preferred_channels"><el-checkbox value="IN_APP">站内信</el-checkbox><el-checkbox value="WECHAT_OFFICIAL_ACCOUNT">微信公众号</el-checkbox></el-checkbox-group></el-form-item>
            <el-button type="primary" @click="savePreferences">保存偏好</el-button>
          </el-form>
        </section>
      </el-tab-pane>

      <el-tab-pane label="密码管理">
        <section class="panel sensitive-panel"><div class="panel-header"><div><h3>修改密码</h3><p>密码属于敏感信息，系统不会回显当前密码内容。</p></div><el-tag type="danger">敏感操作</el-tag></div>
          <el-form label-width="110px" style="max-width:520px">
            <el-form-item label="当前密码"><el-input v-model="password.old_password" type="password" show-password/></el-form-item>
            <el-form-item label="新密码"><el-input v-model="password.new_password" type="password" show-password/></el-form-item>
            <el-form-item label="确认密码"><el-input v-model="password.confirm" type="password" show-password/></el-form-item>
            <el-button type="primary" @click="changePassword">修改密码</el-button>
          </el-form>
        </section>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>
<script setup lang="ts">import { onMounted,ref } from 'vue';import { ElMessage } from 'element-plus';import { userApi } from '@/api/user';import { authApi } from '@/api/auth';import type { UserPreferences,UserProfile } from '@/types';const profile=ref<UserProfile|null>(null);const preferences=ref<UserPreferences|null>(null);const password=ref({old_password:'',new_password:'',confirm:''});async function load(){const [p,pr]=await Promise.all([userApi.profile(),userApi.preferences()]);profile.value=p;preferences.value={...pr,preferred_channels:pr.preferred_channels.filter(channel=>channel!=='EMAIL')}}
async function saveProfile(){if(profile.value)profile.value=await userApi.updateProfile({display_name:profile.value.display_name,avatar_url:profile.value.avatar_url,timezone:profile.value.timezone});ElMessage.success('已保存')}
async function savePreferences(){if(preferences.value){const payload={...preferences.value,preferred_channels:preferences.value.preferred_channels.filter(channel=>channel!=='EMAIL')};preferences.value=await userApi.updatePreferences(payload)}ElMessage.success('已保存')}
async function changePassword(){if(password.value.new_password!==password.value.confirm)return ElMessage.error('两次密码不一致');await authApi.changePassword({old_password:password.value.old_password,new_password:password.value.new_password});password.value={old_password:'',new_password:'',confirm:''};ElMessage.success('密码已修改')}
onMounted(load)
</script>
