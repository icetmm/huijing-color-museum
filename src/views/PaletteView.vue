<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { COLORS } from '@/data/colors'
import { hexToRgb, rgbToHsl, isLightColor, relativeLuminance } from '@/utils/colorMath'
import { useThemeStore } from '@/stores/themeStore'
import CustomSelect from '@/components/CustomSelect.vue'

const route = useRoute()
const router = useRouter()
const store = useThemeStore()

const categories = ['全部', '青', '赤', '黄', '白', '黑']
const resolveCategory = (cat) => (typeof cat === 'string' && categories.includes(cat) ? cat : '全部')

const activeCategory = ref(resolveCategory(route.query.category))
const sourceFilter = ref('全部')
const sortBy = ref('default')
const keyword = ref('')
const flippedMap = ref({})
const tiltRafMap = new WeakMap()

const sourceOptions = [
  { value: '全部', label: '全部颜料来源' },
  { value: '矿物颜料', label: '矿物颜料' },
  { value: '植物染料', label: '植物染料' },
  { value: '传统合色', label: '传统合色' }
]
const sortOptions = [
  { value: 'default', label: '默认馆藏序' },
  { value: 'hue', label: '光谱色相序' },
  { value: 'light-desc', label: '明度由浅至深' },
  { value: 'light-asc', label: '明度由深至浅' },
  { value: 'lightfast', label: '耐光稳定性优先' }
]

function selectCategory(cat) {
  const normalized = resolveCategory(cat)
  activeCategory.value = normalized
  const targetQuery = normalized === '全部' ? {} : { category: normalized }
  if ((route.query.category || undefined) !== targetQuery.category) {
    router.replace({ name: 'palette', query: targetQuery })
  }
}

watch(
  () => route.query.category,
  (cat) => {
    activeCategory.value = resolveCategory(cat)
  }
)

const filteredColors = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  const list = COLORS.filter((c) => {
    if (activeCategory.value !== '全部' && c.category !== activeCategory.value) return false
    if (sourceFilter.value !== '全部' && c.source !== sourceFilter.value) return false
    if (kw) {
      const hay = `${c.name} ${c.pinyin} ${c.hex} ${c.chem} ${c.dynasty} ${c.poem}`.toLowerCase()
      if (!hay.includes(kw)) return false
    }
    return true
  })

  if (sortBy.value === 'hue') {
    return [...list].sort((a, b) => rgbToHsl(hexToRgb(a.hex)).h - rgbToHsl(hexToRgb(b.hex)).h)
  }
  if (sortBy.value === 'light-desc') {
    return [...list].sort((a, b) => relativeLuminance(hexToRgb(b.hex)) - relativeLuminance(hexToRgb(a.hex)))
  }
  if (sortBy.value === 'light-asc') {
    return [...list].sort((a, b) => relativeLuminance(hexToRgb(a.hex)) - relativeLuminance(hexToRgb(b.hex)))
  }
  if (sortBy.value === 'lightfast') {
    return [...list].sort((a, b) => b.lightfast - a.lightfast)
  }
  return list
})

async function toggleFlip(id, e) {
  const next = !flippedMap.value[id]
  flippedMap.value[id] = next
  const scene = e?.currentTarget?.closest?.('.flip-scene')
  const wrap = scene?.querySelector?.('.tilt-wrap')
  if (wrap) wrap.style.transform = 'rotateX(0deg) rotateY(0deg)'
  await nextTick()
  const targetSelector = next ? '[data-flip-back-btn]' : '[data-flip-front-btn]'
  scene?.querySelector?.(targetSelector)?.focus({ preventScroll: true })
}

function handleTilt(id, e) {
  if (flippedMap.value[id]) return
  const scene = e.currentTarget
  const wrap = scene?.querySelector?.('.tilt-wrap')
  if (!wrap) return
  const rect = scene.getBoundingClientRect()
  const x = (e.clientX - rect.left) / rect.width - 0.5
  const y = (e.clientY - rect.top) / rect.height - 0.5
  const prevRaf = tiltRafMap.get(wrap)
  if (prevRaf) cancelAnimationFrame(prevRaf)
  tiltRafMap.set(
    wrap,
    requestAnimationFrame(() => {
      wrap.style.transform = `rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg)`
    })
  )
}

function resetTilt(e) {
  const wrap = e.currentTarget?.querySelector?.('.tilt-wrap')
  if (!wrap) return
  const prevRaf = tiltRafMap.get(wrap)
  if (prevRaf) cancelAnimationFrame(prevRaf)
  wrap.style.transform = 'rotateX(0deg) rotateY(0deg)'
}

function openDetail(id) {
  router.push(`/color/${id}`)
}
</script>

<template>
  <div class="page-container">
    <div class="palette-top-bar">
      <div>
        <h2 class="section-title">传统色谱馆</h2>
        <p class="section-sub" style="margin-bottom: 0">
          浏览全部 {{ COLORS.length }} 种中国传统色，支持按五正色、颜料来源、光学排序与关键词检索，并可翻转赏析诗句与矿物档案。
        </p>
      </div>
    </div>

    <!-- 传统色谱筛选与展示 -->
    <div>
      <div class="filter-bar card">
        <div class="filter-tabs">
          <button
            v-for="cat in categories"
            :key="cat"
            type="button"
            class="chip"
            :class="{ active: activeCategory === cat }"
            @click="selectCategory(cat)"
          >
            {{ cat }}
          </button>
          <span class="result-count">共 {{ filteredColors.length }} / {{ COLORS.length }} 色</span>
        </div>

        <div class="filter-controls">
          <CustomSelect
            v-model="sourceFilter"
            :options="sourceOptions"
            aria-label="颜料来源筛选"
            min-width="142px"
          />

          <CustomSelect
            v-model="sortBy"
            :options="sortOptions"
            aria-label="色谱排序方式"
            min-width="142px"
          />

          <div class="search-wrap">
            <input
              v-model="keyword"
              type="text"
              class="input-field search-input"
              placeholder="检索色名、朝代、化学成分..."
            />
            <button
              v-if="keyword"
              type="button"
              class="search-clear"
              aria-label="清空关键词"
              @click="keyword = ''"
            >
              ✕
            </button>
          </div>
        </div>
      </div>

      <p v-if="!filteredColors.length" class="empty-result card">
        未找到匹配的传统色，请尝试切换分类或清空检索关键词。
      </p>

      <TransitionGroup v-else name="card-grid" tag="div" class="palette-grid">
        <div
          v-for="c in filteredColors"
          :key="c.id"
          class="flip-scene"
          @mousemove="handleTilt(c.id, $event)"
          @mouseleave="resetTilt($event)"
        >
          <div class="tilt-wrap">
            <div class="flip-inner" :class="{ 'is-flipped': flippedMap[c.id] }">
              <!-- 正面 -->
              <article class="flip-face flip-front" :aria-hidden="Boolean(flippedMap[c.id])">
                <div
                  class="color-swatch"
                  :style="{ background: c.hex }"
                  @click="openDetail(c.id)"
                >
                  <span
                    class="swatch-tag"
                    :class="{ 'light-tag': isLightColor(c.hex, 0.55) }"
                  >
                    {{ c.category }} · {{ c.source }}
                  </span>
                  <span
                    class="swatch-tag"
                    :class="{ 'light-tag': isLightColor(c.hex, 0.55) }"
                  >
                    {{ c.dynasty }}
                  </span>
                </div>

                <div class="color-info">
                  <div>
                    <div class="color-head">
                      <h3>
                        <RouterLink
                          :to="`/color/${c.id}`"
                          class="color-name-link"
                          :tabindex="flippedMap[c.id] ? -1 : 0"
                          :aria-label="`查看「${c.name}」颜料档案`"
                        >
                          {{ c.name }}
                        </RouterLink>
                      </h3>
                      <button
                        type="button"
                        class="color-hex"
                        title="点击复制 HEX"
                        :aria-label="`复制「${c.name}」HEX 色值 ${c.hex.toUpperCase()}`"
                        :tabindex="flippedMap[c.id] ? -1 : 0"
                        @click.stop="store.copyText(c.hex.toUpperCase())"
                      >
                        {{ c.hex.toUpperCase() }}
                      </button>
                    </div>
                    <div class="color-pinyin">{{ c.pinyin }}</div>
                  </div>

                  <div class="color-card-actions">
                    <button
                      type="button"
                      class="mini-btn"
                      data-keep-dock
                      :tabindex="flippedMap[c.id] ? -1 : 0"
                      @click="store.applyTheme(c)"
                    >
                      试色
                    </button>
                    <button
                      type="button"
                      class="mini-btn"
                      :class="{ 'fav-active': store.isFavorite(c.id) }"
                      :tabindex="flippedMap[c.id] ? -1 : 0"
                      @click="store.toggleFavorite(c.id)"
                    >
                      {{ store.isFavorite(c.id) ? '已收藏' : '收藏' }}
                    </button>
                    <button
                      type="button"
                      class="mini-btn"
                      data-flip-front-btn
                      :tabindex="flippedMap[c.id] ? -1 : 0"
                      @click="toggleFlip(c.id, $event)"
                    >
                      翻转
                    </button>
                  </div>
                </div>
              </article>

              <!-- 背面 -->
              <article class="flip-face flip-back" :aria-hidden="!flippedMap[c.id]">
                <div>
                  <div class="back-head">
                    <strong>{{ c.name }}</strong>
                    <span>{{ c.dynasty }}</span>
                  </div>
                  <p class="back-poem">“{{ c.poem }}”</p>
                  <div class="back-meta">
                    <div><strong>化学成分：</strong>{{ c.chem }}</div>
                    <div><strong>常见载体：</strong>{{ c.carrier }}</div>
                  </div>
                </div>

                <div class="color-card-actions">
                  <button
                    type="button"
                    class="mini-btn"
                    data-keep-dock
                    :tabindex="flippedMap[c.id] ? 0 : -1"
                    @click="store.applyTheme(c)"
                  >
                    试色
                  </button>
                  <button
                    type="button"
                    class="mini-btn"
                    :class="{ 'fav-active': store.isFavorite(c.id) }"
                    :tabindex="flippedMap[c.id] ? 0 : -1"
                    @click="store.toggleFavorite(c.id)"
                  >
                    {{ store.isFavorite(c.id) ? '已藏' : '收藏' }}
                  </button>
                  <RouterLink
                    :to="`/color/${c.id}`"
                    class="mini-btn"
                    :tabindex="flippedMap[c.id] ? 0 : -1"
                  >
                    档案
                  </RouterLink>
                  <button
                    type="button"
                    class="mini-btn"
                    data-flip-back-btn
                    :tabindex="flippedMap[c.id] ? 0 : -1"
                    @click="toggleFlip(c.id, $event)"
                  >
                    翻回
                  </button>
                </div>
              </article>
            </div>
          </div>
        </div>
      </TransitionGroup>
    </div>
  </div>
</template>

<style scoped>
.palette-top-bar {
  margin-bottom: 18px;
}

.result-count {
  font-size: 12px;
  color: var(--ink-muted);
  margin-left: 4px;
}

.filter-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 22px;
  padding: 14px 16px;
}

.filter-tabs,
.filter-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.search-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  max-width: 100%;
}

.search-input {
  width: 260px;
  max-width: 100%;
  padding-right: 32px;
}

.search-clear {
  position: absolute;
  right: 8px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: none;
  background: rgba(58, 47, 40, 0.12);
  color: var(--ink-secondary);
  font-size: 11px;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;
}

.search-clear:hover {
  background: var(--seal-red);
  color: #faf6f0;
}

.empty-result {
  text-align: center;
  color: var(--ink-muted);
  padding: 36px;
}

.palette-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(234px, 1fr));
  gap: 18px;
}

.card-grid-enter-active {
  transition: opacity 0.24s ease, transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
}

.card-grid-leave-active {
  transition: opacity 0.15s ease;
}

.card-grid-enter-from,
.card-grid-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.97);
}

.flip-scene {
  perspective: 1100px;
  height: 278px;
}

.tilt-wrap {
  width: 100%;
  height: 100%;
  transition: transform 0.18s ease-out;
  transform-style: preserve-3d;
}

.flip-inner {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 0.62s cubic-bezier(0.22, 1, 0.36, 1);
}

.flip-inner.is-flipped {
  transform: rotateY(180deg);
}

.flip-inner.is-flipped .flip-front {
  pointer-events: none;
}

.flip-inner:not(.is-flipped) .flip-back {
  pointer-events: none;
}

.flip-face {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  background: var(--bg-silk);
  border: 1.5px solid var(--border-ink);
  border-radius: var(--radius);
  overflow: hidden;
  box-shadow: var(--shadow-editorial);
  display: flex;
  flex-direction: column;
}

.flip-back {
  transform: rotateY(180deg);
  padding: 16px;
  justify-content: space-between;
  background: linear-gradient(160deg, var(--bg-silk), var(--bg-paper));
}

.color-swatch {
  height: 124px;
  padding: 10px;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  cursor: pointer;
  border-bottom: 1.5px solid var(--border-ink);
}

.swatch-tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(24, 20, 18, 0.36);
  color: #faf6f0;
  backdrop-filter: blur(4px);
}

.swatch-tag.light-tag {
  background: rgba(58, 47, 40, 0.14);
  color: #2c231e;
}

.color-info {
  padding: 12px 14px;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.color-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 6px;
}

.color-head h3 {
  font-family: var(--font-serif);
  font-size: 19px;
}

.color-name-link {
  display: inline-block;
  color: inherit;
  text-decoration: none;
  border-radius: 3px;
  transition: color 0.16s ease;
}

.color-name-link:hover,
.color-name-link:focus-visible {
  color: var(--seal-red);
}

.color-hex {
  font-family: Consolas, monospace;
  font-size: 12px;
  color: var(--ink-secondary);
  cursor: pointer;
  padding: 2px 7px;
  border-radius: 4px;
  border: 1px solid transparent;
  background: var(--bg-subtle);
  transition: border-color 0.16s ease, color 0.16s ease, background-color 0.16s ease;
}

.color-hex:hover,
.color-hex:focus-visible {
  border-color: var(--border-ink);
  color: var(--ink-primary);
  background: var(--bg-paper);
}

.color-pinyin {
  font-size: 12px;
  color: var(--ink-muted);
  margin-top: 2px;
}

.color-card-actions {
  display: flex;
  gap: 6px;
}

.color-card-actions .mini-btn {
  flex: 1;
}

.back-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 8px;
}

.back-head strong {
  font-family: var(--font-serif);
  font-size: 18px;
}

.back-head span {
  font-size: 12px;
  color: var(--ink-muted);
}

.back-poem {
  font-family: var(--font-serif);
  font-size: 13px;
  color: var(--ink-primary);
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--border-soft);
}

.back-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--ink-secondary);
}
</style>
