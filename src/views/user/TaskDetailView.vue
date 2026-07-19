<template>
  <div class="page page-wide task-detail-page">
    <div class="task-breadcrumb"><button type="button" @click="$router.back()">← 返回任务</button><span>/</span><span>{{ task?.title || '任务详情' }}</span></div>

    <template v-if="task">
      <section class="task-detail-shell">
        <main class="task-main-pane">
          <div class="task-main-toolbar">
            <el-button v-if="task.status==='PENDING'" type="primary" @click="start">开始任务</el-button>
            <el-button v-if="task.status!=='DONE'" type="success" @click="complete">标记完成</el-button>
            <span class="toolbar-spacer"></span>
            <button class="icon-action" type="button" title="收藏">☆</button>
            <button class="icon-action" type="button" title="更多">•••</button>
          </div>

          <div class="task-title-block">
            <span class="task-complete-ring" :class="{'is-done':task.status==='DONE'}">{{task.status==='DONE'?'✓':''}}</span>
            <div><h1>{{task.title}}</h1></div>
          </div>

          <div class="task-properties">
            <div class="task-property"><span>状态</span><div><el-tag :type="statusTagType(task.status)">{{statusName[task.status]}}</el-tag></div></div>
            <div class="task-property"><span>优先级</span><div><el-tag :type="priorityTagType(task.priority)">{{priorityText(task.priority)}}</el-tag></div></div>
            <div class="task-property"><span>计划开始</span><div class="property-value"><i>▣</i>{{fmtDateTime(task.planned_start_at)}}</div></div>
            <div class="task-property"><span>计划结束</span><div class="property-value"><i>▣</i>{{fmtDateTime(task.planned_end_at)}}</div></div>
            <div class="task-property"><span>截止时间</span><div class="property-value" :class="{'is-danger':task.overdue}"><i>⚑</i>{{fmtDateTime(task.deadline_at)}}</div></div>
            <div class="task-property"><span>预计耗时</span><div class="property-value"><i>◷</i>{{fmtMinutes(task.estimated_minutes)}}</div></div>
          </div>

          <section class="task-description-section">
            <div class="section-label">任务说明</div>
            <p>{{task.description||'暂无描述。你可以通过任务计划或日程看板编辑任务基本信息。'}}</p>
          </section>

          <section class="task-progress-section">
            <div class="task-progress-head"><div><span class="section-label">完成进度</span><strong>{{task.progress}}%</strong></div><el-button v-if="task.status!=='DONE'" link @click="openProgress">更新进度</el-button></div>
            <div class="task-progress-track"><span :style="{width:`${task.progress}%`}"></span></div>
            <div class="progress-stats"><span>预计 {{fmtMinutes(task.estimated_minutes)}}</span><span>实际 {{fmtMinutes(task.actual_minutes)}}</span><span>版本 v{{task.version}}</span></div>
          </section>

          <section class="task-activity">
            <div class="section-label">执行记录</div>
            <div class="activity-item"><div class="activity-avatar">AI</div><div><strong>FlowPilot 已同步任务数据</strong><p>当前页面显示的是后端返回的任务状态、时间和进度。</p><small>{{fmtDateTime(task.updated_at)}}</small></div></div>
            <div class="activity-composer"><div class="activity-avatar is-user">你</div><div><span>通过“更新进度”或“申请延期”记录任务变化</span></div></div>
          </section>
        </main>

        <aside class="task-side-pane">
          <div class="side-card">
            <div class="side-card-head"><span>任务操作</span><small>明确命令流转</small></div>
            <button v-if="task.status==='PENDING'" type="button" @click="start"><i>▶</i><span><strong>开始任务</strong><small>状态切换为进行中</small></span></button>
            <button v-if="task.status!=='DONE'" type="button" @click="openProgress"><i>↗</i><span><strong>更新进度</strong><small>记录完成比例和实际耗时</small></span></button>
            <button v-if="task.status!=='DONE'" type="button" @click="complete"><i>✓</i><span><strong>标记完成</strong><small>完成当前任务</small></span></button>
            <button v-if="task.status!=='DONE'" type="button" @click="openPostpone"><i>▣</i><span><strong>申请延期</strong><small>调整计划开始与结束时间</small></span></button>
          </div>
          <div class="side-card side-card--info">
            <div class="side-card-head"><span>任务信息</span></div>
            <dl><div><dt>任务 ID</dt><dd>{{task.id}}</dd></div><div><dt>数据版本</dt><dd>v{{task.version}}</dd></div><div><dt>风险状态</dt><dd :class="{'danger-text':task.overdue}">{{task.overdue?'已逾期':'正常'}}</dd></div></dl>
          </div>
          <el-button class="delete-task-button" type="danger" plain @click="remove">删除任务</el-button>
        </aside>
      </section>
    </template>

    <el-skeleton v-else :rows="8" animated/>

    <el-dialog v-model="progressVisible" title="更新任务进度" width="480px">
      <div class="progress-dialog-card"><strong>完成比例：{{progressForm.progress}}%</strong><el-slider v-model="progressForm.progress" :max="100" show-input/></div>
      <el-form label-width="100px"><el-form-item label="实际分钟"><el-input-number v-model="progressForm.actual_minutes" :min="0"/></el-form-item></el-form>
      <template #footer><el-button @click="progressVisible=false">取消</el-button><el-button type="primary" @click="saveProgress">保存进度</el-button></template>
    </el-dialog>

    <el-dialog v-model="postponeVisible" title="申请延期" width="540px">
      <el-alert type="warning" :closable="false" title="延期将改变计划时间，请填写新时间和原因。" style="margin-bottom:16px"/>
      <el-form label-width="100px">
        <el-form-item label="新开始"><el-date-picker v-model="postponeForm.new_planned_start_at" type="datetime" value-format="YYYY-MM-DDTHH:mm:ssZ"/></el-form-item>
        <el-form-item label="新结束"><el-date-picker v-model="postponeForm.new_planned_end_at" type="datetime" value-format="YYYY-MM-DDTHH:mm:ssZ"/></el-form-item>
        <el-form-item label="延期原因"><el-input v-model="postponeForm.reason" type="textarea" placeholder="说明延期原因"/></el-form-item>
      </el-form>
      <template #footer><el-button @click="postponeVisible=false">取消</el-button><el-button type="primary" @click="savePostpone">提交延期</el-button></template>
    </el-dialog>
  </div>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { tasksApi } from '@/api/tasks'
import type { Task } from '@/types'
import { fmtDateTime, fmtMinutes, priorityTagType, priorityText, statusName, statusTagType } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const task = ref<Task|null>(null)
const progressVisible = ref(false)
const postponeVisible = ref(false)
const progressForm = ref({progress:0,actual_minutes:null as number|null})
const postponeForm = ref({new_planned_start_at:'',new_planned_end_at:'',reason:''})

async function load(){ task.value=await tasksApi.get(String(route.params.id)) }
async function start(){await tasksApi.start(task.value!.id);await load()}
function openProgress(){progressForm.value={progress:task.value!.progress,actual_minutes:task.value!.actual_minutes};progressVisible.value=true}
async function saveProgress(){await tasksApi.updateProgress(task.value!.id,task.value!.version,progressForm.value);progressVisible.value=false;await load()}
async function complete(){const {value}=await ElMessageBox.prompt('填写实际耗时（分钟，可留空）','完成任务',{inputPattern:/^\d*$/,inputErrorMessage:'请输入整数'});await tasksApi.complete(task.value!.id,value?Number(value):null);await load();ElMessage.success('任务已完成')}
function openPostpone(){postponeForm.value={new_planned_start_at:task.value!.planned_start_at||'',new_planned_end_at:task.value!.planned_end_at||'',reason:''};postponeVisible.value=true}
async function savePostpone(){if(!postponeForm.value.reason.trim())return ElMessage.warning('延期原因必填');await tasksApi.postpone(task.value!.id,postponeForm.value);postponeVisible.value=false;await load()}
async function remove(){await ElMessageBox.confirm('确认软删除该任务？','删除',{type:'warning'});await tasksApi.remove(task.value!.id,task.value!.version);router.replace('/calendar')}

onMounted(load)
</script>
<style scoped>
.task-detail-page{padding-top:20px}.task-breadcrumb{display:flex;align-items:center;gap:8px;margin-bottom:12px;color:#9aa1ae;font-size:10px}.task-breadcrumb button{border:0;background:transparent;color:#666ede;cursor:pointer}.task-detail-shell{display:grid;grid-template-columns:minmax(0,1fr) 300px;min-height:650px;overflow:hidden;border:1px solid #e1e4ea;border-radius:16px;background:#fff;box-shadow:0 8px 28px rgba(36,45,70,.055)}.task-main-pane{padding:0 28px 30px}.task-main-toolbar{display:flex;align-items:center;gap:8px;height:62px;border-bottom:1px solid #eceef2}.toolbar-spacer{flex:1}.icon-action{width:32px;height:32px;border:0;border-radius:8px;background:transparent;color:#88909e;cursor:pointer}.icon-action:hover{background:#f2f3f6}.task-title-block{display:grid;grid-template-columns:38px minmax(0,1fr);gap:13px;align-items:flex-start;padding:27px 0 22px}.task-complete-ring{display:grid;place-items:center;width:31px;height:31px;margin-top:4px;border:1.5px solid #aeb5c1;border-radius:50%;color:#fff}.task-complete-ring.is-done{border-color:#50b98a;background:#50b98a}.task-project-label{color:#999fac;font-size:9px;font-weight:700}.task-title-block h1{margin:5px 0 0;color:#252c3b;font-size:25px;line-height:1.3;letter-spacing:-.035em}.task-properties{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #eaecf1;border-left:1px solid #eaecf1}.task-property{display:grid;grid-template-columns:90px minmax(0,1fr);align-items:center;min-height:56px;padding:8px 13px;border-right:1px solid #eaecf1;border-bottom:1px solid #eaecf1}.task-property>span{color:#959ca9;font-size:9px}.property-value{display:flex;align-items:center;gap:7px;color:#505869;font-size:10px}.property-value i{display:grid;place-items:center;width:23px;height:23px;border-radius:7px;background:#f1f2f6;color:#798191;font-style:normal}.property-value.is-danger{color:#cf4650}.task-description-section,.task-progress-section,.task-activity{margin-top:23px}.section-label{color:#8e95a2;font-size:9px;font-weight:760;letter-spacing:.06em;text-transform:uppercase}.task-description-section p{margin:9px 0 0;padding:15px;border:1px solid #e9ebf0;border-radius:10px;background:#fafbfc;color:#697182;line-height:1.75}.task-progress-head{display:flex;align-items:center;justify-content:space-between}.task-progress-head>div{display:flex;align-items:center;gap:10px}.task-progress-head strong{color:#4c52c8}.task-progress-track{height:8px;margin-top:11px;overflow:hidden;border-radius:99px;background:#eceef3}.task-progress-track span{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#625de0,#55a6df)}.progress-stats{display:flex;justify-content:space-between;margin-top:8px;color:#9ba1ad;font-size:9px}.task-activity{padding-top:21px;border-top:1px solid #eceef2}.activity-item,.activity-composer{display:flex;gap:11px;margin-top:13px}.activity-avatar{display:grid;place-items:center;width:31px;height:31px;flex:0 0 auto;border-radius:10px;background:#e8e5ff;color:#5a55d4;font-size:9px;font-weight:700}.activity-avatar.is-user{border-radius:50%;background:#f5ddc4;color:#9a5d2e}.activity-item strong{color:#4a5262;font-size:10px}.activity-item p{margin:4px 0;color:#7d8494;font-size:10px}.activity-item small{color:#abb0ba;font-size:8px}.activity-composer>div:last-child{display:flex;align-items:center;min-height:42px;flex:1;padding:0 13px;border:1px solid #e5e7ec;border-radius:10px;color:#a0a6b2;font-size:9px}.task-side-pane{padding:18px;border-left:1px solid #e6e8ed;background:#fafbfc}.side-card{overflow:hidden;margin-bottom:13px;border:1px solid #e3e5ea;border-radius:12px;background:#fff}.side-card-head{display:flex;justify-content:space-between;padding:13px;border-bottom:1px solid #eceef2}.side-card-head span{color:#535b6b;font-size:10px;font-weight:700}.side-card-head small{color:#a2a8b3;font-size:8px}.side-card>button{display:flex;align-items:center;gap:10px;width:100%;min-height:56px;padding:8px 12px;border:0;border-bottom:1px solid #eff0f3;background:#fff;text-align:left;cursor:pointer}.side-card>button:last-child{border-bottom:0}.side-card>button:hover{background:#f7f7fb}.side-card>button i{display:grid;place-items:center;width:28px;height:28px;flex:0 0 auto;border-radius:9px;background:#efedff;color:#5c57d6;font-style:normal}.side-card>button span{min-width:0}.side-card>button strong,.side-card>button small{display:block}.side-card>button strong{color:#4b5363;font-size:10px}.side-card>button small{margin-top:2px;color:#9ba1ad;font-size:8px}.side-card--info dl{margin:0;padding:5px 13px 12px}.side-card--info dl>div{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid #f0f1f3}.side-card--info dl>div:last-child{border-bottom:0}.side-card--info dt{color:#9aa1ad;font-size:9px}.side-card--info dd{overflow:hidden;margin:0;color:#5e6676;font-family:var(--fp-font-mono);font-size:8px;text-overflow:ellipsis;white-space:nowrap}.danger-text{color:#d14a53!important}.delete-task-button{width:100%}.progress-dialog-card{padding:14px;border-radius:10px;margin-bottom:16px;background:#f7f7fb}
@media(max-width:960px){.task-detail-shell{grid-template-columns:1fr}.task-side-pane{border-top:1px solid #e6e8ed;border-left:0}.task-side-pane{display:grid;grid-template-columns:1fr 1fr;gap:12px}.task-side-pane .side-card,.delete-task-button{margin:0}.delete-task-button{grid-column:1/-1}}
@media(max-width:767px){.task-main-pane{padding:0 16px 22px}.task-main-toolbar{overflow:auto}.task-properties{grid-template-columns:1fr}.task-title-block h1{font-size:21px}.task-side-pane{grid-template-columns:1fr}.delete-task-button{grid-column:auto}.progress-stats{flex-direction:column;gap:4px}}
</style>
