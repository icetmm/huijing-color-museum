<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { COLORS } from '@/data/colors'
import { useThemeStore } from '@/stores/themeStore'
import { contrastRatio } from '@/utils/colorMath'
import { CARRIER_OPTIONS, mixHex, buildCarrierSVG } from '@/utils/carrierVectors'
import ArtifactStage3D from '@/components/ArtifactStage3D.vue'

const route = useRoute()
const store = useThemeStore()

const dockRef = ref(null)
const stageRef = ref(null)
const pillBtnRef = ref(null)
const leftSlotBtnRef = ref(null)
const rightSlotBtnRef = ref(null)
const viewMode = ref('curtain') // 'curtain' | '3d'
const curtainPos = ref(50)
const isDragging = ref(false)
const isAnimatingSweep = ref(false)

// 双色自选色板状态：null | 'left' | 'right'
const pickerSide = ref(null)
const pickerCategory = ref('全部')
const pickerCategories = ['全部', '青', '赤', '黄', '白', '黑']

let sweepTimer = null
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false

// 首页与寻色展厅页自带专属 3D 展台，其余页面提供「卷轴拉帘 · 双色试色对照台」
const isVisiblePage = computed(() => route.name !== 'home' && route.name !== 'museum')

const leftColor = computed(() => store.previousColor)
const rightColor = computed(() => store.currentColor)

const leftBg = computed(() => mixHex(leftColor.value.hex, '#f8f4ec', 0.84))
const rightBg = computed(() => mixHex(rightColor.value.hex, '#f8f4ec', 0.84))

const leftTitleColor = computed(() =>
  contrastRatio(leftColor.value.hex, leftBg.value) < 3 ? '#2c231e' : leftColor.value.hex
)
const rightTitleColor = computed(() =>
  contrastRatio(rightColor.value.hex, rightBg.value) < 3 ? '#2c231e' : rightColor.value.hex
)

const leftCarrierSvg = computed(() =>
  buildCarrierSVG(store.activeCarrier, leftColor.value, 'lg')
)
const rightCarrierSvg = computed(() =>
  buildCarrierSVG(store.activeCarrier, rightColor.value, 'lg')
)

// 真实手撕宣纸毛边中轴：同一套微锯齿节点同步驱动右侧裁剪与素白纸纤维描边
const DECKLE_POINTS = [
  [0, 0],
  [-1.5, 6],
  [1.0, 12],
  [-1.0, 18],
  [1.5, 25],
  [-1.8, 31],
  [0.8, 38],
  [-1.4, 44],
  [1.2, 51],
  [-1.2, 57],
  [1.0, 64],
  [-1.6, 70],
  [0.9, 77],
  [-1.2, 84],
  [1.2, 90],
  [-1.0, 96],
  [0, 100]
]

const deckleSvgPath = DECKLE_POINTS.map(
  ([dx, yPct], idx) => `${idx === 0 ? 'M' : 'L'}${(11 + dx).toFixed(1)} ${((yPct / 100) * 244).toFixed(1)}`
).join(' ')

const rightClipPath = computed(() => {
  const edgePts = DECKLE_POINTS.map(
    ([dx, yPct]) => `calc(${curtainPos.value}% + ${dx}px) ${yPct}%`
  ).join(', ')
  return `polygon(${edgePts}, 100% 100%, 100% 0%)`
})

const filteredPickerColors = computed(() =>
  pickerCategory.value === '全部'
    ? COLORS
    : COLORS.filter((c) => c.category === pickerCategory.value)
)

const pairRatio = computed(() => contrastRatio(leftColor.value.hex, rightColor.value.hex))
const pairHint = computed(() => {
  if (leftColor.value.id === rightColor.value.id) return '左右同色 · 点击上方左/右色丸可自选两色对比'
  if (pairRatio.value >= 4.5) return '明度反差清晰 · 适合字底直接叠用'
  if (pairRatio.value >= 3) return '中等明度差 · 适合标题与主辅色搭配'
  return '同明度撞色 · 建议以素宣留白过渡'
})

const bothFavorited = computed(
  () => store.isFavorite(leftColor.value.id) && store.isFavorite(rightColor.value.id)
)

async function closePicker(restoreFocus = false) {
  const prevSide = pickerSide.value
  pickerSide.value = null
  if (restoreFocus && prevSide) {
    await nextTick()
    const targetBtn = prevSide === 'left' ? leftSlotBtnRef.value : rightSlotBtnRef.value
    targetBtn?.focus({ preventScroll: true })
  }
}

async function closeDock(restoreFocus = false) {
  pickerSide.value = null
  store.miniStageOpen = false
  if (restoreFocus) {
    await nextTick()
    pillBtnRef.value?.focus({ preventScroll: true })
  }
}

function togglePicker(side) {
  viewMode.value = 'curtain'
  if (pickerSide.value === side) {
    closePicker(false)
  } else {
    pickerSide.value = side
  }
}

function choosePickerColor(color) {
  if (!pickerSide.value) return
  const side = pickerSide.value
  store.setCompareColor(side, color.id)
  closePicker(true)
  if (side === 'left') {
    triggerCurtainSweep(26, 50)
  }
}

function savePairToFavorites() {
  if (bothFavorited.value) {
    store.showToast(`「${leftColor.value.name}」与「${rightColor.value.name}」均已在我的色单中`)
    return
  }
  const ids = Array.from(new Set([leftColor.value.id, rightColor.value.id]))
  store.addFavoritesBatch(
    ids,
    ids.length > 1
      ? `已将「${leftColor.value.name} × ${rightColor.value.name}」双色收入我的色单`
      : `已收藏「${rightColor.value.name}」至我的色单`
  )
}

function triggerCurtainSweep(startPct = 74, endPct = 50) {
  if (sweepTimer) clearTimeout(sweepTimer)
  if (reducedMotion) {
    curtainPos.value = endPct
    return
  }
  isAnimatingSweep.value = false
  curtainPos.value = startPct
  sweepTimer = setTimeout(() => {
    isAnimatingSweep.value = true
    curtainPos.value = endPct
    sweepTimer = setTimeout(() => {
      isAnimatingSweep.value = false
    }, 360)
  }, 40)
}

// 每次点击新色卡「试色」时，轻扫过中轴展示新旧交替
watch(
  () => store.compareStamp,
  () => {
    if (isVisiblePage.value && store.miniStageOpen && viewMode.value === 'curtain') {
      triggerCurtainSweep(72, 50)
    }
  }
)

watch(
  () => route.fullPath,
  () => {
    store.miniStageOpen = false
    pickerSide.value = null
  }
)

watch(
  () => store.miniStageOpen,
  (open) => {
    if (!open) pickerSide.value = null
  }
)

function updateCurtainFromClientX(clientX) {
  const el = stageRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  if (!rect.width) return
  const pct = ((clientX - rect.left) / rect.width) * 100
  curtainPos.value = Math.max(6, Math.min(94, pct))
}

function onStagePointerDown(e) {
  if (e.target.closest?.('.curtain-tag-btn')) return
  pickerSide.value = null
  isDragging.value = true
  isAnimatingSweep.value = false
  stageRef.value?.setPointerCapture?.(e.pointerId)
  updateCurtainFromClientX(e.clientX)
}

function onStagePointerMove(e) {
  if (!isDragging.value) return
  updateCurtainFromClientX(e.clientX)
}

function onStagePointerUp() {
  isDragging.value = false
}

function onStageKeyDown(e) {
  if (e.key === 'ArrowLeft') {
    e.preventDefault()
    isAnimatingSweep.value = false
    curtainPos.value = Math.max(6, curtainPos.value - 5)
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    isAnimatingSweep.value = false
    curtainPos.value = Math.min(94, curtainPos.value + 5)
  }
}

function onDocPointerDown(e) {
  if (!store.miniStageOpen || !isVisiblePage.value) return
  if (dockRef.value?.contains(e.target)) return
  if (e.target?.closest?.('[data-keep-dock]')) return
  store.miniStageOpen = false
}

function onKeyDown(e) {
  if (e.key === 'Escape') {
    if (pickerSide.value) {
      closePicker(true)
    } else if (store.miniStageOpen) {
      closeDock(true)
    }
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocPointerDown)
  window.addEventListener('keydown', onKeyDown)
})

onBeforeUnmount(() => {
  if (sweepTimer) clearTimeout(sweepTimer)
  document.removeEventListener('pointerdown', onDocPointerDown)
  window.removeEventListener('keydown', onKeyDown)
})
</script>

<template>
  <div v-if="isVisiblePage" ref="dockRef">
    <!-- 收起态：右下角双色卷轴试色胶囊 -->
    <Transition name="pill-pop">
      <button
        v-if="!store.miniStageOpen"
        ref="pillBtnRef"
        type="button"
        class="dock-pill"
        title="展开卷轴双色试色对照台"
        @click="store.miniStageOpen = true"
      >
        <span class="dual-orbs" aria-hidden="true">
          <span class="pill-dot is-prev" :style="{ background: leftColor.hex }"></span>
          <span class="pill-dot is-cur" :style="{ background: rightColor.hex }"></span>
        </span>
        <span class="pill-label-full">卷轴试色</span>
        <span class="pill-label-short">试色</span>
        <span class="pill-pair"> · <strong>{{ leftColor.name }}</strong> / <strong>{{ rightColor.name }}</strong></span>
        <span class="pill-arrow">▲</span>
      </button>
    </Transition>

    <!-- 展开态：效果四「卷轴拉帘 · 双色自选实时对照台」 -->
    <Transition name="curtain-rise">
      <section
        v-if="store.miniStageOpen"
        class="curtain-dock"
        role="region"
        aria-label="卷轴拉帘双色试色对照台"
      >
        <header class="dock-header">
          <!-- 左/右双色自选控件 -->
          <div class="color-pair-selectors">
            <button
              ref="leftSlotBtnRef"
              type="button"
              class="color-slot-btn"
              :class="{ active: pickerSide === 'left' }"
              title="点击自选左侧对照色"
              @click="togglePicker('left')"
            >
              <span class="slot-role">左色</span>
              <span class="pill-dot" :style="{ background: leftColor.hex }"></span>
              <strong>{{ leftColor.name }}</strong>
              <span class="slot-caret">▾</span>
            </button>

            <button
              type="button"
              class="swap-icon-btn"
              title="互换左右两色"
              aria-label="互换左右两色"
              @click="store.swapCompareColors()"
            >
              ⇄
            </button>

            <button
              ref="rightSlotBtnRef"
              type="button"
              class="color-slot-btn"
              :class="{ active: pickerSide === 'right' }"
              title="点击自选右侧试色"
              @click="togglePicker('right')"
            >
              <span class="slot-role">右色</span>
              <span class="pill-dot" :style="{ background: rightColor.hex }"></span>
              <strong>{{ rightColor.name }}</strong>
              <span class="slot-caret">▾</span>
            </button>
          </div>

          <div class="dock-mode-switch" role="tablist" aria-label="试色模式">
            <button
              type="button"
              role="tab"
              :aria-selected="viewMode === 'curtain'"
              class="mode-btn"
              :class="{ active: viewMode === 'curtain' }"
              @click="viewMode = 'curtain'"
            >
              2D 卷轴对照
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="viewMode === '3d'"
              class="mode-btn"
              :class="{ active: viewMode === '3d' }"
              @click="viewMode = '3d'; pickerSide = null"
            >
              3D 四器赏釉
            </button>
          </div>

          <div class="dock-head-actions">
            <RouterLink :to="`/color/${rightColor.id}`" class="mini-btn">档案</RouterLink>
            <button
              type="button"
              class="mini-btn"
              title="收起试色卷轴 (Esc)"
              @click="closeDock(true)"
            >
              收起 ✕
            </button>
          </div>
        </header>

        <!-- 宣纸 45 色快速自选浮盘（支持自由指定左色或右色） -->
        <Transition name="picker-slide">
          <div v-if="pickerSide" class="color-picker-tray" role="dialog" :aria-label="pickerSide === 'left' ? '选择左侧对照色' : '选择右侧试色'">
            <div class="picker-top">
              <div class="picker-heading">
                <strong>{{ pickerSide === 'left' ? '自选左侧对照色' : '自选右侧当前色' }}</strong>
                <div class="picker-cats">
                  <button
                    v-for="cat in pickerCategories"
                    :key="cat"
                    type="button"
                    class="picker-cat-btn"
                    :class="{ active: pickerCategory === cat }"
                    @click="pickerCategory = cat"
                  >
                    {{ cat }}
                  </button>
                </div>
              </div>
              <button type="button" class="mini-btn" @click="closePicker(true)">关闭</button>
            </div>

            <div class="picker-grid">
              <button
                v-for="c in filteredPickerColors"
                :key="c.id"
                type="button"
                class="picker-swatch-chip"
                :class="{
                  selected: (pickerSide === 'left' ? leftColor.id : rightColor.id) === c.id,
                  opposite: (pickerSide === 'left' ? rightColor.id : leftColor.id) === c.id
                }"
                :title="`${c.name} ${c.hex.toUpperCase()} · ${c.dynasty}`"
                @click="choosePickerColor(c)"
              >
                <span class="picker-dot" :style="{ background: c.hex }"></span>
                <span>{{ c.name }}</span>
              </button>
            </div>
          </div>
        </Transition>

        <!-- 模式 1：效果四 · 卷轴拉帘 2D 四器实时对照 -->
        <template v-if="viewMode === 'curtain'">
          <div
            ref="stageRef"
            class="curtain-stage"
            :class="{ 'is-dragging': isDragging }"
            @pointerdown="onStagePointerDown"
            @pointermove="onStagePointerMove"
            @pointerup="onStagePointerUp"
            @pointercancel="onStagePointerUp"
          >
            <!-- 左底幕 -->
            <div class="curtain-pane" :style="{ background: leftBg }">
              <div class="curtain-info is-left" :class="{ 'is-faded': curtainPos < 26 }">
                <button
                  type="button"
                  class="curtain-tag-btn"
                  title="点击更换左侧对照色"
                  @pointerdown.stop
                  @click.stop="togglePicker('left')"
                >
                  左色 · 换色 ▾
                </button>
                <h4 :style="{ color: leftTitleColor }">
                  {{ leftColor.name }}
                  <code>{{ leftColor.hex.toUpperCase() }}</code>
                </h4>
                <p class="curtain-poem">“{{ leftColor.poem }}”</p>
              </div>
              <div class="curtain-svg-box" v-html="leftCarrierSvg"></div>
            </div>

            <!-- 右覆幕（沿手撕宣纸毛边实时裁切） -->
            <div
              class="curtain-right-overlay"
              :class="{ 'is-sweeping': isAnimatingSweep }"
              :style="{ clipPath: rightClipPath }"
            >
              <div class="curtain-pane" :style="{ background: rightBg }">
                <div class="curtain-svg-box" v-html="rightCarrierSvg"></div>
                <div class="curtain-info is-right" :class="{ 'is-faded': curtainPos > 74 }">
                  <button
                    type="button"
                    class="curtain-tag-btn is-new"
                    title="点击更换右侧试色"
                    @pointerdown.stop
                    @click.stop="togglePicker('right')"
                  >
                    右色 · 换色 ▾
                  </button>
                  <h4 :style="{ color: rightTitleColor }">
                    {{ rightColor.name }}
                    <code>{{ rightColor.hex.toUpperCase() }}</code>
                  </h4>
                  <p class="curtain-poem">“{{ rightColor.poem }}”</p>
                </div>
              </div>
            </div>

            <!-- 方案 5：手撕宣纸 · 毛边叠纸中轴（独立无嵌套滑块，支持键盘方向键调节） -->
            <div
              class="curtain-handle"
              :class="{ 'is-sweeping': isAnimatingSweep, 'is-dragging': isDragging }"
              :style="{ left: `${curtainPos}%` }"
              tabindex="0"
              role="slider"
              aria-label="左右拖动或按方向键调节宣纸对比中轴"
              aria-valuemin="6"
              aria-valuemax="94"
              :aria-valuenow="Math.round(curtainPos)"
              @keydown="onStageKeyDown"
            >
              <svg class="deckle-svg" viewBox="0 0 22 244" preserveAspectRatio="none" aria-hidden="true">
                <path
                  :d="deckleSvgPath"
                  fill="none"
                  stroke="#faf6ee"
                  stroke-width="3"
                  stroke-linejoin="round"
                  opacity="0.94"
                />
                <path
                  :d="deckleSvgPath"
                  fill="none"
                  stroke="#3a2f28"
                  stroke-width="1"
                  stroke-opacity="0.4"
                  stroke-linejoin="round"
                />
              </svg>
              <span class="deckle-grip" aria-hidden="true"></span>
            </div>
          </div>

          <footer class="curtain-footer">
            <span class="contrast-summary">
              明度对比度 <strong>{{ pairRatio.toFixed(2) }}:1</strong>
              <span class="contrast-hint">（{{ pairHint }}）</span>
            </span>

            <div class="curtain-controls">
              <div class="carrier-group" role="group" aria-label="选择 2D 对比器物">
                <button
                  v-for="item in CARRIER_OPTIONS"
                  :key="item.key"
                  type="button"
                  class="mini-btn"
                  :class="{ 'carrier-active': store.activeCarrier === item.key }"
                  @click="store.setActiveCarrier(item.key)"
                >
                  {{ item.shortLabel }}
                </button>
              </div>
              <button
                type="button"
                class="mini-btn"
                :class="{ 'fav-active': bothFavorited }"
                title="将当前对比的左右两色一并加入我的色单"
                @click="savePairToFavorites"
              >
                {{ bothFavorited ? '双色已藏' : '双色入单' }}
              </button>
            </div>
          </footer>
        </template>

        <!-- 模式 2：可选切换至 3D 四器展台（折扇 / 茶盏 / 玉璧 / 晶簇） -->
        <div v-else class="dock-3d-wrap">
          <ArtifactStage3D :compact="true" />
        </div>
      </section>
    </Transition>
  </div>
</template>

<style scoped>
.dock-pill {
  position: fixed;
  right: 20px;
  bottom: 22px;
  z-index: 160;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 15px;
  border-radius: 999px;
  background: var(--bg-silk);
  color: var(--ink-primary);
  border: 1.5px solid var(--border-ink);
  box-shadow: 3px 3px 0 var(--border-ink);
  font-size: 13px;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.dock-pill:hover {
  transform: translate(-1px, -2px);
  box-shadow: 4px 5px 0 var(--border-ink);
}

.dock-pill:active {
  transform: translate(1.5px, 1.5px);
  box-shadow: 1.5px 1.5px 0 var(--border-ink);
}

.pill-label-short {
  display: none;
}

.dual-orbs {
  display: inline-flex;
  align-items: center;
}

.pill-dot {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  border: 1.5px solid var(--border-ink);
  flex-shrink: 0;
  transition: background-color 0.28s ease;
}

.pill-dot.is-cur {
  margin-left: -4px;
}

.pill-arrow {
  font-size: 10px;
  color: var(--seal-red);
}

.curtain-dock {
  position: fixed;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  width: min(840px, calc(100vw - 24px));
  z-index: 165;
  background: var(--bg-silk);
  border: 1.5px solid var(--border-ink);
  border-radius: 8px;
  box-shadow: 5px 6px 0 rgba(58, 47, 40, 0.24), 0 18px 42px rgba(24, 18, 14, 0.2);
  overflow: hidden;
}

.dock-header {
  padding: 8px 14px;
  background: var(--bg-paper);
  border-bottom: 1.5px solid var(--border-ink);
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

/* 顶栏双色自选胶囊 */
.color-pair-selectors {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.color-slot-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px 4px 7px;
  border-radius: 999px;
  border: 1.5px solid var(--border-soft);
  background: var(--bg-silk);
  color: var(--ink-primary);
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.18s ease;
}

.color-slot-btn:hover {
  border-color: var(--border-ink);
}

.color-slot-btn.active {
  border-color: var(--seal-red);
  box-shadow: 0 0 0 2px rgba(156, 75, 65, 0.16);
}

.color-slot-btn strong {
  font-family: var(--font-serif);
  font-size: 13.5px;
  font-weight: 700;
}

.slot-role {
  font-size: 10.5px;
  color: var(--ink-muted);
}

.slot-caret {
  font-size: 10px;
  color: var(--ink-muted);
}

.swap-icon-btn {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 1px solid var(--border-soft);
  background: var(--bg-silk);
  color: var(--ink-secondary);
  font-size: 12px;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: all 0.18s ease;
}

.swap-icon-btn:hover {
  border-color: var(--border-ink);
  color: var(--seal-red);
  transform: rotate(180deg);
}

.dock-mode-switch {
  display: inline-flex;
  padding: 2px;
  border-radius: 999px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-soft);
}

.mode-btn {
  padding: 3px 10px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: var(--ink-secondary);
  font-size: 11.5px;
  cursor: pointer;
  transition: all 0.18s ease;
}

.mode-btn.active {
  background: var(--border-ink);
  color: #faf6f0;
  font-weight: 500;
}

.dock-head-actions {
  display: flex;
  gap: 5px;
}

/* ==================== 宣纸 45 色快速自选浮盘 ==================== */
.color-picker-tray {
  background: var(--bg-silk);
  border-bottom: 1.5px solid var(--border-ink);
  padding: 10px 14px 12px;
}

.picker-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 9px;
}

.picker-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.picker-heading strong {
  font-family: var(--font-serif);
  font-size: 13.5px;
}

.picker-cats {
  display: inline-flex;
  gap: 4px;
}

.picker-cat-btn {
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid var(--border-soft);
  background: var(--bg-paper);
  color: var(--ink-secondary);
  font-size: 11px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.picker-cat-btn:hover {
  border-color: var(--border-ink);
  color: var(--ink-primary);
}

.picker-cat-btn.active {
  background: var(--seal-red);
  color: #faf6f0;
  border-color: var(--border-ink);
}

.picker-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-height: 112px;
  overflow-y: auto;
  padding-right: 4px;
}

.picker-swatch-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px 3px 6px;
  border-radius: 999px;
  border: 1px solid var(--border-soft);
  background: var(--bg-paper);
  color: var(--ink-primary);
  font-size: 11.5px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.picker-swatch-chip:hover {
  border-color: var(--border-ink);
  background: #fffdf9;
  transform: translateY(-1px);
}

.picker-swatch-chip.selected {
  border-color: var(--seal-red);
  background: rgba(156, 75, 65, 0.12);
  color: var(--seal-red);
  font-weight: 600;
}

.picker-swatch-chip.opposite {
  border-style: dashed;
  border-color: var(--border-ink);
}

.picker-dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 1px solid rgba(58, 47, 40, 0.35);
  flex-shrink: 0;
}

.picker-slide-enter-active,
.picker-slide-leave-active {
  transition: opacity 0.18s ease, max-height 0.22s ease;
  max-height: 190px;
  overflow: hidden;
}

.picker-slide-enter-from,
.picker-slide-leave-to {
  opacity: 0;
  max-height: 0;
}

/* ==================== 效果四：精修卷轴拉帘对照画幕 ==================== */
.curtain-stage {
  position: relative;
  height: 242px;
  overflow: hidden;
  user-select: none;
  cursor: ew-resize;
  touch-action: none;
}

.curtain-stage::after {
  content: "";
  position: absolute;
  inset: 7px;
  border: 1px solid rgba(58, 47, 40, 0.12);
  border-radius: 4px;
  pointer-events: none;
  z-index: 3;
}

.curtain-pane {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 16px;
  transition: background-color 0.28s ease;
}

.curtain-right-overlay {
  position: absolute;
  inset: 0;
}

.curtain-right-overlay.is-sweeping {
  transition: clip-path 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}

.curtain-info {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  max-width: 225px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.curtain-info.is-left {
  left: 28px;
  align-items: flex-start;
  text-align: left;
}

.curtain-info.is-right {
  right: 28px;
  align-items: flex-end;
  text-align: right;
}

/* 当卷轴滑至边缘时优雅淡出，彻底避免文字被轴线拦腰截断 */
.curtain-info.is-faded {
  opacity: 0;
  pointer-events: none;
}

.curtain-tag-btn {
  font-size: 10.5px;
  padding: 2px 10px;
  border-radius: 999px;
  border: 1px solid var(--border-ink);
  background: rgba(248, 244, 236, 0.92);
  color: var(--ink-secondary);
  cursor: pointer;
  transition: all 0.16s ease;
}

.curtain-tag-btn:hover {
  border-color: var(--seal-red);
  color: var(--seal-red);
}

.curtain-tag-btn.is-new {
  background: var(--seal-red);
  color: #faf6f0;
  border-color: var(--border-ink);
}

.curtain-tag-btn.is-new:hover {
  background: var(--seal-red-hover);
  color: #faf6f0;
}

.curtain-info h4 {
  font-family: var(--font-serif);
  font-size: 22px;
  line-height: 1.2;
}

.curtain-info h4 code {
  font-family: Consolas, monospace;
  font-size: 11px;
  opacity: 0.78;
  margin-left: 4px;
}

.curtain-poem {
  font-family: var(--font-serif);
  font-size: 12px;
  color: var(--ink-secondary);
  line-height: 1.5;
}

/* 宣纸画心嵌框 */
.curtain-svg-box {
  width: 204px;
  height: 148px;
  border-radius: 6px;
  background: radial-gradient(circle at 50% 45%, #fbf8f1 0%, #f1eadf 100%);
  border: 1.5px solid rgba(58, 47, 40, 0.32);
  box-shadow:
    inset 0 0 0 4px rgba(248, 244, 236, 0.88),
    inset 0 0 0 5px rgba(58, 47, 40, 0.14),
    0 6px 18px rgba(42, 33, 27, 0.08);
  display: grid;
  place-items: center;
  margin-bottom: 22px;
}

/* 手撕宣纸 · 毛边叠纸中轴 */
.curtain-handle {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 22px;
  display: flex;
  justify-content: center;
  transform: translateX(-50%);
  pointer-events: none;
  z-index: 5;
}

.curtain-handle.is-sweeping {
  transition: left 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}

.deckle-svg {
  width: 22px;
  height: 100%;
  overflow: visible;
  filter: drop-shadow(-3px 0 4px rgba(42, 33, 27, 0.18));
}

.deckle-grip {
  position: absolute;
  bottom: 15px;
  left: 50%;
  transform: translateX(-50%);
  width: 6px;
  height: 26px;
  border-radius: 999px;
  background: rgba(58, 47, 40, 0.48);
  border: 1px solid rgba(248, 244, 236, 0.9);
  box-shadow: 0 2px 6px rgba(32, 24, 18, 0.18);
  transition: background-color 0.18s ease, height 0.18s ease, transform 0.18s ease;
}

.curtain-stage:hover .deckle-grip,
.curtain-handle:focus-visible .deckle-grip,
.curtain-handle.is-dragging .deckle-grip {
  background: var(--seal-red);
  height: 30px;
}

.curtain-handle:focus-visible {
  outline: none;
}

.curtain-handle:focus-visible .deckle-grip {
  box-shadow: 0 0 0 3px rgba(156, 75, 65, 0.35), 0 2px 6px rgba(32, 24, 18, 0.22);
}

.curtain-handle.is-dragging .deckle-grip {
  transform: translateX(-50%) scaleX(1.15);
}

.curtain-footer {
  padding: 9px 14px;
  background: var(--bg-paper);
  border-top: 1.5px solid var(--border-ink);
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
}

.contrast-summary {
  color: var(--ink-primary);
}

.contrast-hint {
  color: var(--ink-secondary);
}

.curtain-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.carrier-group {
  display: inline-flex;
  gap: 4px;
}

.carrier-active {
  background: var(--seal-red) !important;
  color: #faf6f0 !important;
  border-color: var(--border-ink) !important;
}

.dock-3d-wrap :deep(.stage-3d-card.compact) {
  min-height: 296px;
}

/* 动效过渡 */
.pill-pop-enter-active,
.pill-pop-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.pill-pop-enter-from,
.pill-pop-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.92);
}

.curtain-rise-enter-active,
.curtain-rise-leave-active {
  transition: opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.curtain-rise-enter-from,
.curtain-rise-leave-to {
  opacity: 0;
  transform: translate(-50%, 16px) scale(0.97);
}

@media (max-width: 720px) {
  .dock-pill {
    right: 12px;
    bottom: 12px;
    padding: 6px 11px;
    font-size: 11.5px;
    gap: 6px;
    background: rgba(248, 244, 236, 0.94);
    backdrop-filter: blur(8px);
  }

  .pill-label-full,
  .pill-pair {
    display: none;
  }

  .pill-label-short {
    display: inline;
    font-weight: 600;
  }

  .curtain-dock {
    bottom: 10px;
    width: calc(100vw - 16px);
  }

  .slot-role {
    display: none;
  }

  .curtain-stage {
    height: 224px;
  }

  .curtain-info {
    top: 14px;
    transform: none;
    max-width: 44%;
  }

  .curtain-info.is-left {
    left: 14px;
  }

  .curtain-info.is-right {
    right: 14px;
  }

  .curtain-info h4 {
    font-size: 16px;
  }

  .curtain-info h4 code,
  .curtain-poem {
    display: none;
  }

  .curtain-svg-box {
    width: 152px;
    height: 114px;
    margin-top: 34px;
    margin-bottom: 24px;
  }

  .contrast-hint {
    display: none;
  }
}
</style>
