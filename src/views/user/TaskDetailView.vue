<template>
  <div class="page">
    <div class="page-header">
      <div><div class="page-eyebrow">U-005 · TASK DETAIL</div><h1 class="page-title">任务详情</h1><p class="page-subtitle">状态通过明确命令流转，逾期为后端时间规则派生的风险标识。</p></div>
      <div class="page-actions"><el-button @click="$router.back()">返回上一页</el-button></div>
    </div>

    <template v-if="task">
      <section class="panel detail-hero">
        <div class="flex between center" style="gap:20px">
          <div><h2>{{task.title}}</h2><p class="muted">{{task.description||'暂无描述'}}</p></div>
          <div class="detail-tags"><el-tag :type="priorityTagType(task.priority)">{{priorityText(task.priority)}}</el-tag><el-tag :type="statusTagType(task.status)">{{statusName[task.status]}}</el-tag><el-tag v-if="task.overdue" type="danger">已逾期</el-tag></div>
        </div>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="计划开始">{{fmtDateTime(task.planned_start_at)}}</el-descriptions-item>
          <el-descriptions-item label="计划结束">{{fmtDateTime(task.planned_end_at)}}</el-descriptions-item>
          <el-descriptions-item label="截止时间">{{fmtDateTime(task.deadline_at)}}</el-descriptions-item>
          <el-descriptions-item label="预计耗时">{{fmtMinutes(task.estimated_minutes)}}</el-descriptions-item>
          <el-descriptions-item label="实际耗时">{{fmtMinutes(task.actual_minutes)}}</el-descriptions-item>
          <el-descriptions-item label="数据版本"><span class="code">v{{task.version}}</span></el-descriptions-item>
        </el-descriptions>
        <div style="margin-top:18px"><div class="flex between center" style="margin-bottom:7px"><strong>完成进度</strong><span class="muted">{{task.progress}}%</span></div><el-progress :percentage="task.progress" :show-text="false"/></div>
        <div class="toolbar" style="margin-top:18px">
          <el-button v-if="task.status==='PENDING'" type="primary" @click="start">开始任务</el-button>
          <el-button v-if="task.status!=='DONE'" type="success" @click="openProgress">更新进度</el-button>
          <el-button v-if="task.status!=='DONE'" @click="complete">标记完成</el-button>
          <el-button v-if="task.status!=='DONE'" @click="openPostpone">申请延期</el-button>
          <el-button type="danger" plain @click="remove">删除任务</el-button>
        </div>
      </section>
    </template>

    <el-skeleton v-else :rows="8" animated/>

    <el-dialog v-model="progressVisible" title="更新任务进度" width="480px">
      <div class="panel-subtle" style="padding:14px;border-radius:10px;margin-bottom:16px"><strong>完成比例：{{progressForm.progress}}%</strong><el-slider v-model="progressForm.progress" :max="100" show-input/></div>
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
