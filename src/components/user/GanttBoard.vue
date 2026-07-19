<template><div ref="root" class="gantt-root" /></template>
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { gantt } from 'dhtmlx-gantt'
import dayjs from 'dayjs'
import type { PlanItem } from '@/types'
const props=defineProps<{items:PlanItem[];readonly?:boolean}>()
const emit=defineEmits<{change:[items:PlanItem[]];select:[item:PlanItem]}>()
const root=ref<HTMLDivElement>(); let ids:string[]=[]
function data(){return {data:props.items.map(item=>({id:item.client_item_id,text:item.title,start_date:new Date(item.planned_start_at),end_date:new Date(item.planned_end_at),priority:item.priority})),links:props.items.flatMap(item=>item.dependency_client_item_ids.map((dep,index)=>({id:`${dep}-${item.client_item_id}-${index}`,source:dep,target:item.client_item_id,type:'0'})))}}
function render(){if(!root.value)return; gantt.clearAll(); gantt.parse(data())}
onMounted(()=>{
  gantt.config.date_format='%Y-%m-%d %H:%i'; gantt.config.readonly=!!props.readonly; gantt.config.drag_resize=!props.readonly; gantt.config.drag_move=!props.readonly; gantt.config.columns=[{name:'text',label:'任务',tree:true,width:190},{name:'start_date',label:'开始',align:'center',width:130},{name:'duration',label:'工时',align:'center',width:60}]; gantt.config.scale_unit='day'; gantt.config.date_scale='%m-%d'; gantt.config.subscales=[{unit:'hour',step:4,date:'%H:%i'}]; gantt.init(root.value!); render()
  ids.push(gantt.attachEvent('onTaskClick',(id:string|number)=>{const item=props.items.find(x=>x.client_item_id===String(id)); if(item)emit('select',item); return true}))
  ids.push(gantt.attachEvent('onAfterTaskDrag',(id:string|number)=>{const task=gantt.getTask(id);const next=props.items.map(item=>item.client_item_id===String(id)?{...item,planned_start_at:dayjs(task.start_date).toISOString(),planned_end_at:dayjs(task.end_date).toISOString()}:item);emit('change',next)}))
})
watch(()=>props.items,render,{deep:true});watch(()=>props.readonly,v=>{gantt.config.readonly=!!v;render()})
onBeforeUnmount(()=>{ids.forEach(id=>gantt.detachEvent(id));gantt.clearAll()})
</script>
<style scoped>.gantt-root{height:500px;width:100%}</style>
