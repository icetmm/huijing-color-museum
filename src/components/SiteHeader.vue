<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { useThemeStore } from '@/stores/themeStore'

const route = useRoute()
const store = useThemeStore()
const navRef = ref(null)

const navItems = computed(() => [
  { label: '首页', to: '/', name: 'home' },
  { label: '传统色谱', to: '/palette', name: 'palette' },
  { label: '以图寻色 · 实验室', to: '/lab', name: 'lab' },
  { label: '听诗辨色', to: '/explore', name: 'explore' },
  { label: '非遗 · 寻色展厅', to: '/museum', name: 'museum' }
])

function isActive(name) {
  if (name === 'palette' && route.name === 'color-detail') return true
  return route.name === name
}

watch(
  () => route.name,
  async () => {
    await nextTick()
    const activeEl = navRef.value?.querySelector('.nav-link.active')
    activeEl?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
  }
)
</script>

<template>
  <header class="site-header">
    <div class="nav-inner">
      <RouterLink to="/" class="brand">
        <div class="brand-seal" aria-hidden="true">
          <svg viewBox="0 0 64 64" width="38" height="38" fill="none">
            <defs>
              <clipPath id="hdrBrandSquareClip">
                <rect x="8" y="8" width="33" height="33" rx="6" />
              </clipPath>
            </defs>
            <rect x="8" y="8" width="33" height="33" rx="6" fill="#f8f4ec" stroke="#3a2f28" stroke-width="2.6" />
            <circle cx="39" cy="39" r="17.5" fill="#9c4b41" stroke="#3a2f28" stroke-width="2.6" />
            <g clip-path="url(#hdrBrandSquareClip)">
              <circle cx="39" cy="39" r="17.5" fill="#3a2f28" />
            </g>
            <rect x="8" y="8" width="33" height="33" rx="6" fill="none" stroke="#3a2f28" stroke-width="2.6" />
            <circle cx="39" cy="39" r="17.5" fill="none" stroke="#3a2f28" stroke-width="2.6" />
          </svg>
        </div>
        <div class="brand-text">
          <h1>绘境</h1>
          <small>HUIJING · COLOR MUSEUM</small>
        </div>
      </RouterLink>

      <nav ref="navRef" class="main-nav" aria-label="主导航">
        <RouterLink
          v-for="item in navItems"
          :key="item.name"
          :to="item.to"
          class="nav-link"
          :class="{ active: isActive(item.name) }"
        >
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="nav-tools">
        <RouterLink
          to="/tokens"
          class="drawer-trigger"
          :class="{ active: isActive('tokens') }"
        >
          <span>我的色单</span>
          <span class="count-badge">{{ store.favorites.length }}</span>
        </RouterLink>
      </div>
    </div>
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgba(239, 233, 223, 0.94);
  backdrop-filter: blur(12px);
  border-bottom: 1.5px solid var(--border-ink);
}

.nav-inner {
  max-width: 1260px;
  margin: 0 auto;
  padding: 10px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-seal {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
}

.brand:hover .brand-seal {
  transform: scale(1.05);
}

.brand-text h1 {
  font-family: var(--font-serif);
  font-size: 19px;
  letter-spacing: 3px;
  line-height: 1.15;
}

.brand-text small {
  display: block;
  font-size: 10px;
  color: var(--ink-muted);
  letter-spacing: 1.2px;
}

.main-nav {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.nav-link {
  font-size: 13px;
  color: var(--ink-secondary);
  padding: 6px 12px;
  border-radius: 999px;
  border: 1.5px solid transparent;
  transition: all 0.2s ease;
}

.nav-link:hover {
  color: var(--ink-primary);
  background: rgba(var(--theme-rgb), 0.1);
}

.nav-link.active {
  background: var(--seal-red);
  color: #faf6f0;
  border-color: var(--border-ink);
  box-shadow: 2px 2px 0 var(--border-ink);
  font-weight: 500;
}

.nav-tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

.drawer-trigger {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1.5px solid var(--border-ink);
  background: var(--bg-silk);
  font-size: 12px;
  color: var(--ink-primary);
  cursor: pointer;
  transition: all 0.2s ease;
}

.drawer-trigger:hover {
  border-color: var(--seal-red);
  color: var(--seal-red);
}

.drawer-trigger.active {
  background: var(--seal-red);
  color: #faf6f0;
  border-color: var(--border-ink);
  box-shadow: 2px 2px 0 var(--border-ink);
}

.drawer-trigger.active .count-badge {
  background: #faf6f0;
  color: var(--seal-red);
}

.theme-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 1px solid rgba(58, 47, 40, 0.35);
}

.count-badge {
  background: var(--seal-red);
  color: #faf6f0;
  font-size: 11px;
  padding: 0 7px;
  border-radius: 999px;
  font-weight: 600;
}

@media (max-width: 767px) {
  .nav-inner {
    padding: 10px 14px;
    gap: 8px 10px;
  }
  .main-nav {
    order: 3;
    width: 100%;
    overflow-x: visible;
    flex-wrap: wrap;
    gap: 4px 6px;
    padding: 2px 0 0;
  }
  .nav-link {
    white-space: nowrap;
    font-size: 12px;
    padding: 4px 9px;
  }
}
</style>
