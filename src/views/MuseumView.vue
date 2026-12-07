<script setup>
import { ref } from 'vue'
import { HERITAGE_SPOTS } from '@/data/museumData'
import { useThemeStore } from '@/stores/themeStore'
import GalleryStage3D from '@/components/GalleryStage3D.vue'

const store = useThemeStore()

// 若用户当前全局釉色恰好对应某个非遗产地，优先定位至该产地
const matchedSpot = HERITAGE_SPOTS.find((s) => s.colorId === store.currentColorId)
const activeSpotId = ref(matchedSpot ? matchedSpot.id : HERITAGE_SPOTS[0].id)

function selectSpotById(id) {
  activeSpotId.value = id
}
</script>

<template>
  <div class="page-container museum-page">
    <h2 class="section-title">非遗 · 寻色展厅</h2>
    <p class="section-sub">
      漫游全国六大传统颜料非遗特展，自由切换观展机位与六地实景壁画，轻点画作步入高清画境点色寻源。
    </p>

    <!-- 一体化沉浸核心：3D 寻色展厅 + 六幅非遗实景壁画 + 高清画境点色寻源 -->
    <GalleryStage3D :active-spot-id="activeSpotId" @select-spot="selectSpotById" />
  </div>
</template>

<style scoped>
.museum-page {
  padding-bottom: 36px;
}
</style>
