<template><div ref="el" :style="{height}" /></template>
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts'
const props=withDefaults(defineProps<{option:echarts.EChartsOption;height?:string}>(),{height:'320px'})
const el=ref<HTMLDivElement>(); let chart:echarts.ECharts|undefined
function render(){if(!el.value)return; chart ||= echarts.init(el.value); chart.setOption(props.option,true)}
onMounted(()=>{render();window.addEventListener('resize',resize)}); watch(()=>props.option,render,{deep:true}); function resize(){chart?.resize()}; onBeforeUnmount(()=>{window.removeEventListener('resize',resize);chart?.dispose()})
</script>
