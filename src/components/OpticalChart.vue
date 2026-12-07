<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import * as echarts from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { hexToRgb } from '@/utils/colorMath'

echarts.use([BarChart, GridComponent, TooltipComponent, CanvasRenderer])

const props = defineProps({
  hex: { type: String, required: true },
  name: { type: String, required: true }
})

const chartRef = ref(null)
let chartInstance = null
let resizeObserver = null

function renderChart() {
  if (!chartInstance) return
  const rgb = hexToRgb(props.hex)

  chartInstance.setOption(
    {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: 46, right: 20, top: 24, bottom: 32 },
      xAxis: {
        type: 'category',
        data: ['R 红光通道', 'G 绿光通道', 'B 蓝光通道'],
        axisLine: { lineStyle: { color: '#3a2f28' } },
        axisLabel: { color: '#332923', fontSize: 12 }
      },
      yAxis: {
        type: 'value',
        max: 255,
        splitLine: { lineStyle: { color: 'rgba(58,47,40,0.12)', type: 'dashed' } },
        axisLabel: { color: '#63554b', formatter: '{value}' }
      },
      series: [
        {
          name: `${props.name} RGB`,
          type: 'bar',
          barWidth: '42%',
          data: [
            { value: rgb.r, itemStyle: { color: '#b53f3a', borderRadius: [4, 4, 0, 0] } },
            { value: rgb.g, itemStyle: { color: '#3d8e6b', borderRadius: [4, 4, 0, 0] } },
            { value: rgb.b, itemStyle: { color: '#2b73af', borderRadius: [4, 4, 0, 0] } }
          ],
          label: {
            show: true,
            position: 'top',
            formatter: '{c}',
            color: '#332923',
            fontFamily: 'Consolas, monospace'
          }
        }
      ]
    },
    true
  )
}

watch([() => props.hex, () => props.name], renderChart)

onMounted(() => {
  if (!chartRef.value) return
  chartInstance = echarts.init(chartRef.value)
  renderChart()
  resizeObserver = new ResizeObserver(() => {
    chartInstance?.resize()
  })
  resizeObserver.observe(chartRef.value)
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  chartInstance?.dispose()
})
</script>

<template>
  <div class="chart-wrap">
    <div class="chart-head">
      <strong>RGB 光学通道分量</strong>
      <span class="tag-pill">0 – 255</span>
    </div>
    <div ref="chartRef" class="chart-canvas"></div>
  </div>
</template>

<style scoped>
.chart-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.chart-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 14px;
}

.chart-tabs {
  display: flex;
  gap: 6px;
}

.chart-canvas {
  width: 100%;
  height: 250px;
}
</style>
