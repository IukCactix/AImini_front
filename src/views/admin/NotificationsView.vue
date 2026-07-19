<template>
  <div class="page page-wide admin-page">
    <div class="page-header"><div><div class="page-eyebrow">A-004 · DELIVERY</div><h1 class="page-title">通知渠道配置</h1><p class="page-subtitle">管理站内信与微信公众号渠道和消息模板；敏感密钥只写入不回显。</p></div></div>

    <el-tabs>
      <el-tab-pane label="渠道" name="channels">
        <section class="panel">
          <div class="panel-header"><div><h3>通知渠道</h3><p>测试结果仅代表当前渠道调用，不等同于配置发布成功。</p></div></div>
          <div style="overflow-x:auto"><el-table :data="channels">
            <el-table-column label="渠道" min-width="170"><template #default="s">{{ channelLabel(s.row.code) }}</template></el-table-column>
            <el-table-column prop="enabled" label="启用" width="90"/>
            <el-table-column prop="app_id" label="App ID" min-width="180"/>
            <el-table-column prop="app_secret_masked" label="密钥掩码" min-width="180" class-name="mono-cell"/>
            <el-table-column label="操作" width="140" fixed="right"><template #default="s"><el-button v-if="auth.isSuperAdmin" link @click="editChannel(s.row)">配置</el-button><el-button v-if="auth.isSuperAdmin" link @click="testChannel(s.row)">测试</el-button></template></el-table-column>
          </el-table></div>
        </section>
      </el-tab-pane>

      <el-tab-pane label="消息模板" name="templates">
        <section class="panel">
          <div class="panel-header"><div><h3>消息模板</h3><p>模板变量保持原始值，编辑只作用于现有字段。</p></div><el-button type="primary" @click="openTemplate">新建模板</el-button></div>
          <div style="overflow-x:auto"><el-table :data="templates"><el-table-column prop="scene" label="场景" min-width="160"/><el-table-column label="渠道" min-width="170"><template #default="s">{{ channelLabel(s.row.channel) }}</template></el-table-column><el-table-column label="主题" min-width="260"><template #default="s"><el-tooltip :content="s.row.subject" placement="top"><span class="template-subject-preview">{{ templateSubjectPreview(s.row.subject) }}</span></el-tooltip></template></el-table-column><el-table-column prop="status" label="状态" width="110"/><el-table-column label="操作" width="90" fixed="right"><template #default="s"><el-button link @click="editTemplate(s.row)">编辑</el-button></template></el-table-column></el-table></div>
        </section>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="channelVisible" title="渠道配置" width="540px">
      <el-alert type="warning" :closable="false" title="App Secret 留空表示不修改，已保存值不会回显。" style="margin-bottom:16px"/>
      <el-form v-if="channelForm" label-width="100px"><el-form-item label="启用"><el-switch v-model="channelForm.enabled"/></el-form-item><el-form-item label="App ID"><el-input v-model="channelForm.app_id"/></el-form-item><el-form-item label="App Secret"><el-input v-model="channelForm.app_secret" type="password" placeholder="留空表示不修改"/></el-form-item></el-form>
      <template #footer><el-button @click="channelVisible=false">取消</el-button><el-button type="primary" @click="saveChannel">保存配置</el-button></template>
    </el-dialog>

    <el-dialog v-model="templateVisible" title="消息模板" width="650px">
      <el-form label-width="90px"><el-form-item label="渠道"><el-select v-model="templateForm.channel"><el-option value="IN_APP" label="站内信"/><el-option value="WECHAT_OFFICIAL_ACCOUNT" label="微信公众号"/></el-select></el-form-item><el-form-item label="场景"><el-input v-model="templateForm.scene"/></el-form-item><el-form-item label="主题模板"><el-input v-model="templateForm.subject"/><div class="template-help">列表会把模板变量显示成易读名称，保存时仍保留原始变量。</div></el-form-item><el-form-item label="正文"><el-input v-model="templateForm.body" class="mono-editor" type="textarea" :rows="7"/></el-form-item></el-form>
      <template #footer><el-button @click="templateVisible=false">取消</el-button><el-button type="primary" @click="saveTemplate">保存模板</el-button></template>
    </el-dialog>
  </div>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { adminApi } from '@/api/admin'
import { useAuthStore } from '@/stores/auth'
import type { MessageTemplate, NotificationChannelConfig, ReminderChannel } from '@/types'
import { channelName } from '@/utils/format'

const auth=useAuthStore()
const channels=ref<NotificationChannelConfig[]>([])
const templates=ref<MessageTemplate[]>([])
const channelVisible=ref(false)
const selectedCode=ref<ReminderChannel>('IN_APP')
const channelForm=ref<any>(null)
const templateVisible=ref(false)
const editingTemplate=ref<MessageTemplate|null>(null)
const templateForm=ref<any>({channel:'IN_APP',scene:'TASK_REMINDER',subject:'任务提醒：{{task_title}}',body:'您的任务将于 {{start_time}} 开始'})

function channelLabel(value:ReminderChannel){return channelName[value]}
function templateSubjectPreview(value:string){
  const labels:Record<string,string>={task_title:'任务名称',start_time:'任务开始时间',end_time:'任务结束时间',deadline_at:'任务截止时间',reminder_time:'提醒时间'}
  return String(value||'').replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g,(_,key:string)=>labels[key]||`变量：${key}`)
}

async function load(){
  channels.value=(await adminApi.notificationChannels()).items.filter(item=>item.code!=='EMAIL')
  templates.value=(await adminApi.messageTemplates({limit:100})).items.filter(item=>item.channel!=='EMAIL')
}
function editChannel(channel:NotificationChannelConfig){selectedCode.value=channel.code;channelForm.value={enabled:channel.enabled,app_id:channel.app_id||'',app_secret:''};channelVisible.value=true}
async function saveChannel(){await adminApi.updateNotificationChannel(selectedCode.value,channelForm.value);channelVisible.value=false;await load()}
async function testChannel(channel:NotificationChannelConfig){const result=await adminApi.testNotificationChannel(channel.code,'usr_001');ElMessage.success(`测试结果：${result.delivery_status}`)}
function openTemplate(){editingTemplate.value=null;templateForm.value={channel:'IN_APP',scene:'TASK_REMINDER',subject:'任务提醒：{{task_title}}',body:'您的任务将于 {{start_time}} 开始'};templateVisible.value=true}
function editTemplate(template:MessageTemplate){editingTemplate.value=template;templateForm.value=structuredClone(template);if(templateForm.value.channel==='EMAIL')templateForm.value.channel='IN_APP';templateVisible.value=true}
async function saveTemplate(){if(editingTemplate.value)await adminApi.updateMessageTemplate(editingTemplate.value.id,templateForm.value);else await adminApi.createMessageTemplate(templateForm.value);templateVisible.value=false;await load()}

onMounted(load)
</script>

<style scoped>
.template-subject-preview{display:inline-block;max-width:100%;overflow:hidden;color:var(--fp-color-text-strong);text-overflow:ellipsis;white-space:nowrap}.template-help{margin-top:6px;color:var(--fp-color-text-muted);font-size:11px;line-height:1.6}
</style>
