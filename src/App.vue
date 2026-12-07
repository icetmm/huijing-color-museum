<script setup>
import { onMounted } from 'vue'
import { useThemeStore } from '@/stores/themeStore'
import SiteHeader from '@/components/SiteHeader.vue'
import FloatingGlazeDock from '@/components/FloatingGlazeDock.vue'
import ToastBanner from '@/components/ToastBanner.vue'

const store = useThemeStore()

onMounted(() => {
  store.initTheme()
})
</script>

<template>
  <!-- 全局 SVG 色弱视觉模拟滤镜定义 -->
  <svg width="0" height="0" style="position: absolute" aria-hidden="true">
    <defs>
      <filter id="protanopia">
        <feColorMatrix
          type="matrix"
          values="0.567,0.433,0,0,0 0.558,0.442,0,0,0 0,0.242,0.758,0,0 0,0,0,1,0"
        />
      </filter>
      <filter id="deuteranopia">
        <feColorMatrix
          type="matrix"
          values="0.625,0.375,0,0,0 0.7,0.3,0,0,0 0,0.3,0.7,0,0 0,0,0,1,0"
        />
      </filter>
      <filter id="tritanopia">
        <feColorMatrix
          type="matrix"
          values="0.95,0.05,0,0,0 0,0.433,0.567,0,0 0,0.475,0.525,0,0 0,0,0,1,0"
        />
      </filter>
    </defs>
  </svg>

  <SiteHeader />

  <main>
    <RouterView v-slot="{ Component, route }">
      <Transition name="view-fade" mode="out-in">
        <component :is="Component" :key="route.name" />
      </Transition>
    </RouterView>
  </main>

  <footer class="site-footer">
    <p>「绘境」中国传统色 3D 数字博物馆与东方色彩美学平台 · 弘扬中华优秀传统文化与科学美学</p>
  </footer>

  <FloatingGlazeDock />
  <ToastBanner />
</template>

<style scoped>
.site-footer {
  border-top: 1.5px solid var(--border-ink);
  background: rgba(239, 233, 223, 0.85);
  padding: 24px 20px;
  text-align: center;
  color: var(--ink-muted);
  font-size: 13px;
}
</style>
