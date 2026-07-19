<template>
  <div class="page page-wide admin-page">
    <div class="page-header"><div><div class="page-eyebrow">A-002 · AGENT CONTROL</div><h1 class="page-title">Agent 配置</h1><p class="page-subtitle">管理 Agent、Prompt、工具和策略版本；测试、保存与发布保持清晰边界。</p></div></div>

    <el-tabs v-model="tab">
      <el-tab-pane label="Agent" name="agents">
        <section class="panel"><div class="panel-header"><div><h3>Agent 列表</h3><p>启停权限继续由超级管理员条件控制。</p></div></div><div style="overflow-x:auto"><el-table :data="agents"><el-table-column prop="name" label="名称" min-width="160"/><el-table-column prop="description" label="说明" min-width="260"/><el-table-column prop="status" label="状态" width="110"/><el-table-column label="启用" width="100"><template #default="s"><el-switch :model-value="s.row.status==='ENABLED'" :disabled="!auth.isSuperAdmin" @change="setAgent(s.row,$event)"/></template></el-table-column></el-table></div></section>
      </el-tab-pane>

      <el-tab-pane label="Prompt" name="prompts">
        <section class="panel">
          <div class="panel-header"><div><h3>Prompt 模板</h3><p>版本创建后不可变，发布操作与创建版本相互独立。</p></div><el-button v-if="auth.isSuperAdmin" type="primary" @click="promptVisible=true">新建模板</el-button></div>
          <div style="overflow-x:auto"><el-table :data="prompts"><el-table-column prop="name" label="名称" min-width="160"/><el-table-column prop="description" label="说明" min-width="250"/><el-table-column prop="latest_version" label="最新版本" width="110"/><el-table-column prop="published_version" label="已发布" width="110"/><el-table-column label="操作" width="190" fixed="right"><template #default="s"><el-button link @click="openVersion(s.row)">查看/新版本</el-button><el-button link @click="testPrompt(s.row)">测试</el-button></template></el-table-column></el-table></div>
        </section>
      </el-tab-pane>

      <el-tab-pane label="工具" name="tools">
        <section class="panel"><div class="panel-header"><div><h3>工具配置</h3><p>工具路径为只读属性，仅调整现有启用、超时和重试设置。</p></div></div><div style="overflow-x:auto"><el-table :data="tools"><el-table-column prop="name" label="名称" min-width="160"/><el-table-column prop="path" label="只读路径" min-width="300" class-name="mono-cell"/><el-table-column prop="enabled" label="启用" width="90"/><el-table-column prop="timeout_ms" label="超时 ms" width="110"/><el-table-column prop="retry_limit" label="重试" width="90"/><el-table-column label="操作" width="90" fixed="right"><template #default="s"><el-button v-if="auth.isSuperAdmin" link @click="editTool(s.row)">编辑</el-button></template></el-table-column></el-table></div></section>
      </el-tab-pane>

      <el-tab-pane label="策略" name="strategy">
        <section class="panel"><div class="panel-header"><div><h3>规划策略</h3><p>每次提交都会发布新的策略版本，不覆盖既有版本。</p></div></div><el-form v-if="strategy" label-width="170px" style="max-width:620px"><el-form-item label="规划窗口天数"><el-input-number v-model="strategy.planning_window_days"/></el-form-item><el-form-item label="每日最大计划分钟"><el-input-number v-model="strategy.max_daily_planned_minutes"/></el-form-item><el-form-item label="冲突缓冲分钟"><el-input-number v-model="strategy.conflict_buffer_minutes"/></el-form-item><el-button v-if="auth.isSuperAdmin" type="primary" @click="saveStrategy">发布新策略版本</el-button></el-form></section>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="promptVisible" title="新建 Prompt" width="520px"><el-form label-width="90px"><el-form-item label="名称"><el-input v-model="promptForm.name"/></el-form-item><el-form-item label="说明"><el-input v-model="promptForm.description"/></el-form-item></el-form><template #footer><el-button @click="promptVisible=false">取消</el-button><el-button type="primary" @click="createPrompt">创建模板</el-button></template></el-dialog>

    <el-dialog v-model="versionVisible" title="Prompt 版本" width="720px"><div class="readonly-banner"><span aria-hidden="true">i</span><div><strong>版本不可变</strong><div>创建新版本不会自动发布，发布操作需单独确认。</div></div></div><el-input v-model="versionContent" class="mono-editor" type="textarea" :rows="12"/><template #footer><el-button @click="versionVisible=false">关闭</el-button><el-button v-if="auth.isSuperAdmin" type="primary" @click="createVersion">创建不可变版本</el-button><el-button v-if="auth.isSuperAdmin&&selectedPrompt" type="success" @click="publishLatest">发布最新版本</el-button></template></el-dialog>

    <el-dialog v-model="toolVisible" title="编辑工具" width="520px"><el-form v-if="selectedTool" label-width="110px"><el-form-item label="启用"><el-switch v-model="selectedTool.enabled"/></el-form-item><el-form-item label="超时 ms"><el-input-number v-model="selectedTool.timeout_ms"/></el-form-item><el-form-item label="重试次数"><el-input-number v-model="selectedTool.retry_limit"/></el-form-item></el-form><template #footer><el-button @click="toolVisible=false">取消</el-button><el-button type="primary" @click="saveTool">保存配置</el-button></template></el-dialog>
  </div>
</template>
<script setup lang="ts">import { onMounted,ref } from 'vue';import { ElMessage,ElMessageBox } from 'element-plus';import { adminApi } from '@/api/admin';import { useAuthStore } from '@/stores/auth';import type { AdminAgent,AgentTool,PromptTemplate,Strategy } from '@/types';const auth=useAuthStore();const tab=ref('agents');const agents=ref<AdminAgent[]>([]);const prompts=ref<PromptTemplate[]>([]);const tools=ref<AgentTool[]>([]);const strategy=ref<Strategy|null>(null);const promptVisible=ref(false);const promptForm=ref({name:'planner_v2',description:'任务拆解 Prompt v2'});const versionVisible=ref(false);const selectedPrompt=ref<PromptTemplate|null>(null);const versionContent=ref('你是任务拆解助手……');const toolVisible=ref(false);const selectedTool=ref<AgentTool|null>(null);async function load(){const [a,p,t,s]=await Promise.all([adminApi.agents(),adminApi.prompts({limit:100}),adminApi.tools(),adminApi.strategy()]);agents.value=a.items;prompts.value=p.items;tools.value=t.items;strategy.value=s}
async function setAgent(a:AdminAgent,v:any){await adminApi.setAgentStatus(a.id,v?'ENABLED':'DISABLED');await load()}
async function createPrompt(){await adminApi.createPrompt(promptForm.value);promptVisible.value=false;await load()}
async function openVersion(p:PromptTemplate){selectedPrompt.value=p;if(p.latest_version)versionContent.value=(await adminApi.promptVersion(p.id,p.latest_version)).content;versionVisible.value=true}
async function createVersion(){if(!selectedPrompt.value)return;await adminApi.createPromptVersion(selectedPrompt.value.id,versionContent.value);ElMessage.success('版本已创建');await load()}
async function publishLatest(){if(!selectedPrompt.value)return;await adminApi.publishPrompt(selectedPrompt.value.id,selectedPrompt.value.latest_version);ElMessage.success('已发布');await load()}
async function testPrompt(p:PromptTemplate){const r=await adminApi.testPrompt(p.id,{input:{message:'帮我安排培训汇报'},sample_data:'MASKED'});await ElMessageBox.alert(r.output,'测试输出')}
function editTool(t:AgentTool){selectedTool.value=structuredClone(t);toolVisible.value=true}
async function saveTool(){if(!selectedTool.value)return;await adminApi.updateTool(selectedTool.value.id,{enabled:selectedTool.value.enabled,timeout_ms:selectedTool.value.timeout_ms,retry_limit:selectedTool.value.retry_limit});toolVisible.value=false;await load()}
async function saveStrategy(){if(!strategy.value)return;strategy.value=await adminApi.updateStrategy({planning_window_days:strategy.value.planning_window_days,max_daily_planned_minutes:strategy.value.max_daily_planned_minutes,conflict_buffer_minutes:strategy.value.conflict_buffer_minutes});ElMessage.success('已发布新策略')}
onMounted(load)
</script>
