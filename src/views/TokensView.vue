<script setup>
import { ref, computed, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { COLORS } from '@/data/colors'
import { CURATED_PALETTES } from '@/data/museumData'
import { useThemeStore } from '@/stores/themeStore'
import { isLightColor, contrastRatio } from '@/utils/colorMath'
import { mixHex } from '@/utils/carrierVectors'

const router = useRouter()
const store = useThemeStore()

const tokenFormat = ref('css')
const namingMode = ref('pinyin') // 'pinyin' | 'semantic'
const justCopied = ref(false)
const confirmClear = ref(false)
const confirmReplacePresetId = ref(null)
let copyResetTimer = null
let clearConfirmTimer = null
let replaceConfirmTimer = null
const previewScene = ref('poster') // 'poster' | 'web' | 'bookmark'
const activePanel = ref(null) // null | 'presets' | 'add'
const addCategory = ref('全部')
const addCategories = ['全部', '青', '赤', '黄', '白', '黑']

const formats = [
  { key: 'css', label: 'CSS', file: 'huijing-tokens.css' },
  { key: 'tailwind', label: 'Tailwind', file: 'tailwind.colors.js' },
  { key: 'scss', label: 'SCSS', file: '_huijing-tokens.scss' },
  { key: 'json', label: 'JSON', file: 'huijing-tokens.json' }
]
const sceneTabs = [
  { key: 'poster', label: '展览海报' },
  { key: 'swatch', label: '色卡构成' },
  { key: 'web', label: '网页配色' },
  { key: 'bookmark', label: '文创书签' }
]
const roleLabels = ['主色', '强调', '辅色', '点缀', '衬色', '余韵']
const semanticKeys = ['primary', 'accent', 'secondary', 'surface', 'muted', 'ink']

const filteredAddColors = computed(() =>
  addCategory.value === '全部' ? COLORS : COLORS.filter((c) => c.category === addCategory.value)
)

function resetReplaceConfirm() {
  if (replaceConfirmTimer) {
    clearTimeout(replaceConfirmTimer)
    replaceConfirmTimer = null
  }
  confirmReplacePresetId.value = null
}

function toggleTopPanel(panel) {
  resetReplaceConfirm()
  activePanel.value = activePanel.value === panel ? null : panel
}

function appendCuratedPreset(preset) {
  resetReplaceConfirm()
  const wasEmpty = store.favorites.length === 0
  store.addFavoritesBatch(
    preset.colorIds,
    wasEmpty ? `已载入官方雅集「${preset.title}」` : `已追加官方雅集「${preset.title}」至我的色单`
  )
  activePanel.value = null
}

function handleReplacePreset(preset) {
  if (confirmReplacePresetId.value !== preset.id) {
    confirmReplacePresetId.value = preset.id
    if (replaceConfirmTimer) clearTimeout(replaceConfirmTimer)
    replaceConfirmTimer = setTimeout(() => {
      confirmReplacePresetId.value = null
      replaceConfirmTimer = null
    }, 3500)
    return
  }
  resetReplaceConfirm()
  store.replaceFavorites(preset.colorIds, `已将当前色单替换为官方雅集「${preset.title}」`)
  activePanel.value = null
}

const activeFormatMeta = computed(
  () => formats.find((f) => f.key === tokenFormat.value) || formats[0]
)

function getTokenKey(c, idx) {
  if (namingMode.value === 'semantic') {
    return semanticKeys[idx] || `color-${idx + 1}`
  }
  return c.id
}

const generatedCode = computed(() => {
  const items = store.favoriteColors
  if (!items.length) {
    return '// 色单为空，请先前往「传统色谱」收藏心仪传统色'
  }
  if (tokenFormat.value === 'css') {
    return `:root {\n${items
      .map((c, idx) => `  --color-${getTokenKey(c, idx)}: ${c.hex}; /* ${c.name} */`)
      .join('\n')}\n}`
  }
  if (tokenFormat.value === 'tailwind') {
    return `// tailwind.config.js\nexport default {\n  theme: {\n    extend: {\n      colors: {\n${items
      .map((c, idx) => `        '${getTokenKey(c, idx)}': '${c.hex}', // ${c.name}`)
      .join('\n')}\n      }\n    }\n  }\n}`
  }
  if (tokenFormat.value === 'scss') {
    return items
      .map((c, idx) => `$color-${getTokenKey(c, idx)}: ${c.hex}; // ${c.name}`)
      .join('\n')
  }
  const obj = {}
  items.forEach((c, idx) => {
    obj[getTokenKey(c, idx)] = {
      name: c.name,
      hex: c.hex,
      category: c.category,
      source: c.source
    }
  })
  return JSON.stringify(obj, null, 2)
})

// 轻量东方低饱和语法高亮词法切分（纯文本安全渲染）
function tokenizeLine(raw) {
  const tokens = []
  const regex = /(\/\*.*?\*\/|\/\/.*$|--color-[\w-]+|\$color-[\w-]+|"(?:[^"\\]|\\.)*"(?=\s*:)|'(?:[^'\\]|\\.)*'(?=\s*:)|#[0-9a-fA-F]{6}|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:export|default|theme|extend|colors)\b|[{}:;,])/g
  let last = 0
  let m
  while ((m = regex.exec(raw)) !== null) {
    if (m.index > last) {
      tokens.push({ type: 'plain', text: raw.slice(last, m.index) })
    }
    const seg = m[0]
    let type = 'plain'
    if (seg.startsWith('//') || seg.startsWith('/*')) type = 'comment'
    else if (seg.startsWith('--color-') || seg.startsWith('$color-')) type = 'key'
    else if (seg.startsWith('#')) type = 'hex'
    else if ((seg.startsWith('"') || seg.startsWith("'")) && raw.slice(regex.lastIndex).trimStart().startsWith(':')) {
      type = 'key'
    } else if (seg.startsWith('"') || seg.startsWith("'")) {
      type = 'val'
    } else if (/^(export|default|theme|extend|colors)$/.test(seg)) {
      type = 'kw'
    } else if (/^[{}:;,]$/.test(seg)) {
      type = 'punct'
    }
    tokens.push({ type, text: seg })
    last = regex.lastIndex
  }
  if (last < raw.length) {
    tokens.push({ type: 'plain', text: raw.slice(last) })
  }
  return tokens
}

const codeLines = computed(() =>
  generatedCode.value.split('\n').map((raw, idx) => {
    const hexMatch = raw.match(/#[0-9a-fA-F]{6}/)
    const hex = hexMatch ? hexMatch[0].toLowerCase() : null
    const matchedColor = hex
      ? store.favoriteColors.find((c) => c.hex.toLowerCase() === hex) || null
      : null
    return {
      no: idx + 1,
      raw,
      hex,
      color: matchedColor,
      tokens: tokenizeLine(raw)
    }
  })
)

function splitPoemLines(poem) {
  if (!poem) return []
  return poem
    .replace(/[“”]/g, '')
    .split(/[，。；！？、]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 2)
}

function buildTonalRamp(hex, steps = 11) {
  const ramp = []
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1)
    if (t < 0.45) {
      ramp.push(mixHex(hex, '#0d0b0a', ((0.45 - t) / 0.45) * 0.72))
    } else if (t > 0.55) {
      ramp.push(mixHex(hex, '#ffffff', ((t - 0.55) / 0.45) * 0.88))
    } else {
      ramp.push(hex)
    }
  }
  return ramp
}

// 为三场景实时预览智能提取配色角色
const paletteRoles = computed(() => {
  const list = store.favoriteColors
  const c0 = list[0] || { name: '天青', hex: '#2b73af', poem: '雨过天青云破处，这般颜色做将来。', dynasty: '五代 · 宋', pinyin: 'Tiān Qīng' }
  const c1 = list[1] || { name: '朱砂', hex: '#c02c38', poem: '丹青不知老将至。', dynasty: '商周 · 明清', pinyin: 'Zhū Shā' }
  const c2 = list[2] || { name: '石绿', hex: '#3d8e6b', poem: '春风又绿江南岸。', dynasty: '北宋', pinyin: 'Shí Lǜ' }
  const c3 = list[3] || { name: '素宣', hex: '#f7f5f0', poem: c0.poem, dynasty: c0.dynasty }
  const c4 = list[4] || { name: c2.name, hex: mixHex(c2.hex, '#1c1815', 0.35), poem: c2.poem, dynasty: c2.dynasty }
  const lightItem = list.find((c) => isLightColor(c.hex, 0.72))
  const bgHex = lightItem ? mixHex(lightItem.hex, '#fbf9f5', 0.65) : '#fbf9f5'
  const c0Ink = contrastRatio(c0.hex, bgHex) < 3.2 ? '#241c17' : c0.hex
  const c1Ink = contrastRatio(c1.hex, bgHex) < 3.2 ? '#3a2f28' : c1.hex
  const c2Ink = contrastRatio(c2.hex, bgHex) < 3.2 ? '#4a3d35' : c2.hex
  const posterBg = `linear-gradient(150deg, ${mixHex(c0.hex, '#ffffff', 0.1)} 0%, ${c0.hex} 54%, ${mixHex(c0.hex, '#14100d', 0.24)} 100%)`
  const bookmarkStageBg = `radial-gradient(circle at 50% 18%, ${mixHex(c0.hex, '#f8f4ec', 0.88)} 0%, ${mixHex(c2.hex, '#eae2d4', 0.9)} 100%)`
  const dsScales = [
    { role: 'Primary', color: c0 },
    { role: 'Secondary', color: c1 },
    { role: 'Tertiary', color: c2 },
    { role: list.length >= 4 ? 'Accent' : 'Neutral', color: c3 }
  ].map((item) => ({
    role: item.role,
    name: item.color.name,
    hex: item.color.hex,
    on: isLightColor(item.color.hex, 0.5) ? '#241c17' : '#faf6f0',
    ramp: buildTonalRamp(item.color.hex, 11)
  }))
  return {
    c0,
    c1,
    c2,
    c3,
    c4,
    bgHex,
    c0Ink,
    c1Ink,
    c2Ink,
    posterBg,
    poemLines: splitPoemLines(c0.poem),
    c0SoftBg: mixHex(c0.hex, '#ffffff', 0.88),
    c1SoftBg: mixHex(c1.hex, '#ffffff', 0.86),
    c2SoftBg: mixHex(c2.hex, '#ffffff', 0.86),
    c2DeepBg: mixHex(c2.hex, '#0d0c0b', 0.58),
    c2BrightFg: mixHex(c2.hex, '#ffffff', 0.36),
    giantCharColor: mixHex(c0.hex, isLightColor(c0.hex, 0.48) ? '#241c17' : '#faf6f0', 0.9),
    dsScales,
    bookmarkStageBg,
    on0: isLightColor(c0.hex, 0.48) ? '#241c17' : '#faf6f0',
    on1: isLightColor(c1.hex, 0.48) ? '#241c17' : '#faf6f0',
    on2: isLightColor(c2.hex, 0.48) ? '#241c17' : '#faf6f0',
    on3: isLightColor(c3.hex, 0.48) ? '#241c17' : '#faf6f0',
    heroLineColor: isLightColor(c0.hex, 0.48) ? 'rgba(36, 28, 23, 0.2)' : 'rgba(250, 246, 240, 0.28)'
  }
})

function bookmarkCompanionHex(idx) {
  const list = store.favoriteColors
  if (list.length <= 1) return mixHex(list[0]?.hex || '#2b73af', '#faf6ee', 0.5)
  return list[(idx + 1) % list.length].hex
}

function bookmarkAccentHex(idx) {
  const list = store.favoriteColors
  if (list.length <= 2) return mixHex(list[idx % list.length]?.hex || '#2b73af', '#1f1a17', 0.28)
  return list[(idx + 2) % list.length].hex
}

function handleClearFavorites() {
  if (!confirmClear.value) {
    confirmClear.value = true
    if (clearConfirmTimer) clearTimeout(clearConfirmTimer)
    clearConfirmTimer = setTimeout(() => {
      confirmClear.value = false
    }, 3000)
    return
  }
  if (clearConfirmTimer) clearTimeout(clearConfirmTimer)
  confirmClear.value = false
  store.clearFavorites()
}

onBeforeUnmount(() => {
  if (copyResetTimer) clearTimeout(copyResetTimer)
  if (clearConfirmTimer) clearTimeout(clearConfirmTimer)
  if (replaceConfirmTimer) clearTimeout(replaceConfirmTimer)
})

function moveColor(index, delta) {
  const next = index + delta
  if (next < 0 || next >= store.favorites.length) return
  const arr = [...store.favorites]
  ;[arr[index], arr[next]] = [arr[next], arr[index]]
  store.replaceFavorites(arr)
}

function copyTokens() {
  store.copyText(generatedCode.value, `已复制 ${activeFormatMeta.value.label} 配色代码`)
  justCopied.value = true
  if (copyResetTimer) clearTimeout(copyResetTimer)
  copyResetTimer = setTimeout(() => {
    justCopied.value = false
  }, 1800)
}

function isCopyableLine(line) {
  const trimmed = line.raw.trim()
  return Boolean(trimmed && trimmed !== '{' && trimmed !== '}' && trimmed !== '},')
}

function copySingleLine(line) {
  if (!isCopyableLine(line)) return
  const trimmed = line.raw.trim()
  store.copyText(trimmed, `已复制单行：${trimmed.slice(0, 32)}`)
}

function downloadTokens() {
  if (!store.favoriteColors.length) return
  const blob = new Blob([generatedCode.value], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = activeFormatMeta.value.file
  a.click()
  URL.revokeObjectURL(url)
  store.showToast(`已下载 ${activeFormatMeta.value.file}`)
}

// 一键将当前整套色单绘制为 2x 高清收藏级色票长图（超过 6 色自动换行防重叠）
function exportPaletteSheetPng() {
  const items = store.favoriteColors
  if (!items.length) return
  const cols = items.length <= 6 ? items.length : Math.min(6, Math.ceil(items.length / Math.ceil(items.length / 6)))
  const rows = Math.ceil(items.length / cols)
  const w = 1080
  const slipH = rows === 1 ? 340 : 210
  const rowGap = 16
  const topY = 136
  const contentH = rows * slipH + (rows - 1) * rowGap
  const h = topY + contentH + 88
  const dpr = 2

  const canvas = document.createElement('canvas')
  canvas.width = w * dpr
  canvas.height = h * dpr
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  ctx.fillStyle = '#f5efe4'
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = '#3a2f28'
  ctx.lineWidth = 3
  ctx.strokeRect(20, 20, w - 40, h - 40)

  // 顶部标题
  ctx.fillStyle = '#332923'
  ctx.font = 'bold 30px "Songti SC", "SimSun", serif'
  ctx.fillText('绘境 · 定制中国传统色色单', 52, 78)
  ctx.fillStyle = '#8b7d72'
  ctx.font = '14px Georgia, serif'
  ctx.fillText(`HUIJING CURATED PALETTE · ${items.length} TRADITIONAL COLORS`, 52, 106)

  // 右上角朱砂印章
  ctx.fillStyle = '#9c4b41'
  ctx.beginPath()
  ctx.roundRect(w - 98, 46, 46, 46, 4)
  ctx.fill()
  ctx.fillStyle = '#faf6f0'
  ctx.font = 'bold 17px "Songti SC", "SimSun", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('绘境', w - 75, 70)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  // 中间色带长笺（自适应行列数，防止多色文字撞车）
  const padX = 52
  const innerW = w - padX * 2
  const gap = 14

  items.forEach((c, i) => {
    const row = Math.floor(i / cols)
    const col = i % cols
    const rowCount = row === rows - 1 ? items.length - row * cols : cols
    const colW = (innerW - gap * (rowCount - 1)) / rowCount
    const x = padX + col * (colW + gap)
    const y = topY + row * (slipH + rowGap)

    ctx.fillStyle = c.hex
    ctx.fillRect(x, y, colW, slipH)
    ctx.strokeStyle = '#3a2f28'
    ctx.lineWidth = 1.8
    ctx.strokeRect(x, y, colW, slipH)

    const ink = isLightColor(c.hex, 0.45) ? '#2c231e' : '#faf6f0'
    ctx.fillStyle = ink
    ctx.font = '12px Consolas, monospace'
    ctx.fillText(String(i + 1).padStart(2, '0'), x + 14, y + 26)

    const titleSize = colW < 155 ? 20 : 25
    ctx.font = `bold ${titleSize}px "Songti SC", "SimSun", serif`
    ctx.fillText(c.name, x + 14, y + slipH - 42)
    ctx.font = '12.5px Consolas, monospace'
    ctx.fillText(c.hex.toUpperCase(), x + 14, y + slipH - 18)
  })

  ctx.fillStyle = '#7e7065'
  ctx.font = '13px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText('「绘境」中国传统色数字博物馆 · 东方色彩美学平台', 52, h - 38)

  const link = document.createElement('a')
  link.download = `huijing-palette-${items.length}colors.png`
  link.href = canvas.toDataURL('image/png')
  link.click()
  store.showToast('已保存整套色单高清长图')
}
</script>

<template>
  <div class="page-container">
    <!-- 顶部标题与轻量化操作条 -->
    <header class="curator-head">
      <div>
        <h2 class="section-title">我的色单 · 东方色彩策展台</h2>
        <p class="section-sub" style="margin-bottom: 0">
          已臻选 {{ store.favoriteColors.length }} 种传统色 · 悬停色笺可左右调序，首位色自动作为下方四场景主色。
        </p>
      </div>
      <div class="head-actions">
        <button
          type="button"
          class="btn btn-outline"
          :class="{ 'btn-active-panel': activePanel === 'add' }"
          @click="toggleTopPanel('add')"
        >
          {{ activePanel === 'add' ? '收起添色盘' : '＋ 本页快捷添色' }}
        </button>
        <button
          type="button"
          class="btn btn-outline"
          :class="{ 'btn-active-panel': activePanel === 'presets' }"
          @click="toggleTopPanel('presets')"
        >
          {{ activePanel === 'presets' ? '收起雅集预设' : '官方雅集预设' }}
        </button>
        <button
          v-if="store.favoriteColors.length"
          class="btn btn-primary"
          @click="exportPaletteSheetPng"
        >
          导出色单长图
        </button>
      </div>
    </header>

    <!-- 快捷本页添色宣纸浮盘 -->
    <Transition name="panel-fade">
      <section v-if="activePanel === 'add'" class="card quick-add-tray">
        <div class="tray-head">
          <div class="tray-cats">
            <strong style="font-family: var(--font-serif); font-size: 15px; margin-right: 6px">本页快速添减色：</strong>
            <button
              v-for="cat in addCategories"
              :key="cat"
              type="button"
              class="chip"
              :class="{ active: addCategory === cat }"
              @click="addCategory = cat"
            >
              {{ cat }}
            </button>
          </div>
          <RouterLink to="/palette" class="mini-btn">前往完整色谱馆 →</RouterLink>
        </div>
        <div class="tray-swatches">
          <button
            v-for="c in filteredAddColors"
            :key="c.id"
            type="button"
            class="tray-chip"
            :class="{ selected: store.isFavorite(c.id) }"
            @click="store.toggleFavorite(c.id)"
          >
            <span class="tray-dot" :style="{ background: c.hex }"></span>
            <span>{{ c.name }}</span>
            <span v-if="store.isFavorite(c.id)" class="tray-check">✓</span>
          </button>
        </div>
      </section>
    </Transition>

    <!-- 官方雅集精选 6 套预设色盘（空态时直接可见，有色时可随时一键展开） -->
    <Transition name="panel-fade">
      <section v-if="activePanel === 'presets' || !store.favoriteColors.length" class="card presets-tray">
        <div class="tray-head" style="margin-bottom: 12px">
          <div>
            <strong style="font-family: var(--font-serif); font-size: 16px">官方雅集精选预设（6 套主题色盘）</strong>
            <p style="font-size: 12px; color: var(--ink-muted); margin-top: 2px">
              默认以「追加至色单」保留已有收藏；如需整套覆盖，请点击「替换当前色单」并二次确认。
            </p>
          </div>
          <button v-if="store.favoriteColors.length" type="button" class="mini-btn" @click="toggleTopPanel(null)">
            收起 ✕
          </button>
        </div>
        <div class="presets-grid">
          <article v-for="p in CURATED_PALETTES" :key="p.id" class="preset-card">
            <div class="preset-strip">
              <span
                v-for="cid in p.colorIds"
                :key="cid"
                :style="{ background: COLORS.find((x) => x.id === cid)?.hex }"
                :title="COLORS.find((x) => x.id === cid)?.name"
              ></span>
            </div>
            <div class="preset-meta">
              <div class="preset-title-row">
                <strong>{{ p.title }}</strong>
                <span class="preset-scene">{{ p.scene }}</span>
              </div>
              <p>{{ p.desc }}</p>
            </div>
            <div class="preset-acts">
              <button
                type="button"
                class="mini-btn preset-append-btn"
                style="flex: 1"
                @click="appendCuratedPreset(p)"
              >
                {{ store.favoriteColors.length ? '追加至色单' : '载入此套' }}
              </button>
              <button
                v-if="store.favoriteColors.length"
                type="button"
                class="mini-btn preset-replace-btn"
                :class="{ 'is-confirming': confirmReplacePresetId === p.id }"
                title="点击两次确认用此预设覆盖当前色单"
                @click="handleReplacePreset(p)"
              >
                {{ confirmReplacePresetId === p.id ? '确认替换？' : '替换当前色单' }}
              </button>
            </div>
          </article>
        </div>
      </section>
    </Transition>

    <!-- 空状态 -->
    <section v-if="!store.favoriteColors.length" class="card empty-board">
      <h3>色单暂为空白</h3>
      <p>可点击上方任一套「官方雅集精选预设」一键体验，或前往传统色谱馆自由挑选。</p>
      <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap">
        <RouterLink to="/palette" class="btn btn-primary">浏览 45 色传统色谱</RouterLink>
        <RouterLink to="/lab" class="btn btn-outline">前往以图寻中国色</RouterLink>
      </div>
    </section>

    <template v-else>
      <!-- 1. 折扇式色谱长笺主画幅 -->
      <TransitionGroup name="slip-move" tag="section" class="slips-frame">
        <article
          v-for="(c, idx) in store.favoriteColors"
          :key="c.id"
          class="color-slip"
          :class="isLightColor(c.hex, 0.45) ? 'is-light' : 'is-dark'"
          :style="{ background: c.hex }"
        >
          <div class="slip-top">
            <span class="role-tag">
              {{ String(idx + 1).padStart(2, '0') }} · {{ roleLabels[idx] || '配饰' }}
            </span>

            <!-- 右上角无框极简操作项（无外框，单键触碰/聚焦浮现毛玻璃微光） -->
            <div class="slip-ghost-bar">
              <button
                v-if="idx > 0"
                type="button"
                class="ghost-act"
                title="向左调序"
                :aria-label="`将「${c.name}」向左调序`"
                @click="moveColor(idx, -1)"
              >
                <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.5 5.5 8 10 12.5"/></svg>
              </button>
              <button
                v-if="idx < store.favoriteColors.length - 1"
                type="button"
                class="ghost-act"
                title="向右调序"
                :aria-label="`将「${c.name}」向右调序`"
                @click="moveColor(idx, 1)"
              >
                <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5 10.5 8 6 12.5"/></svg>
              </button>
              <button
                type="button"
                class="ghost-act ghost-txt"
                data-keep-dock
                title="卷轴试色"
                @click="store.applyTheme(c)"
              >
                试色
              </button>
              <button
                type="button"
                class="ghost-act ghost-del"
                title="移出色单"
                :aria-label="`将「${c.name}」移出色单`"
                @click="store.toggleFavorite(c.id)"
              >
                <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"/></svg>
              </button>
            </div>
          </div>

          <RouterLink
            :to="`/color/${c.id}`"
            class="slip-mid"
            :aria-label="`查看「${c.name}」颜料档案`"
          >
            <div class="slip-name">{{ c.name }}</div>
            <div class="slip-pinyin">{{ c.pinyin }}</div>
          </RouterLink>

          <button
            type="button"
            class="slip-bottom"
            title="点击复制 HEX"
            :aria-label="`复制「${c.name}」HEX 色值 ${c.hex.toUpperCase()}`"
            @click="store.copyText(c.hex.toUpperCase(), `已复制「${c.name}」${c.hex.toUpperCase()}`)"
          >
            <code>{{ c.hex.toUpperCase() }}</code>
            <span class="slip-dynasty">{{ c.dynasty }}</span>
          </button>
        </article>
      </TransitionGroup>

      <!-- 2. 杂志双栏工作区：左（四场景实时预览） + 右（宣纸乌丝栏工程导出） -->
      <div class="studio-spread">
        <!-- 左：四场景东方视觉实景预览 -->
        <section class="card preview-panel">
          <div class="panel-header">
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
              <h3>实景配色应用预览</h3>
              <span v-if="store.favoriteColors.length < 3" class="fallback-notice">
                当前不足 3 色 · 已自动补入示例辅色演示
              </span>
            </div>
            <div class="scene-switch">
              <button
                v-for="tab in sceneTabs"
                :key="tab.key"
                class="chip"
                :class="{ active: previewScene === tab.key }"
                @click="previewScene = tab.key"
              >
                {{ tab.label }}
              </button>
            </div>
          </div>

          <Transition name="scene-fade" mode="out-in">
            <!-- 场景 A：展览海报（方案 12 · 错位阶梯纯色块 · 国际平面展风格） -->
            <div v-if="previewScene === 'poster'" key="poster" class="mock-poster">
              <div class="poster-step-sheet">
                <div class="p12-steps" aria-hidden="true">
                  <div class="p12-s1" :style="{ background: paletteRoles.c0.hex }"></div>
                  <div class="p12-s2" :style="{ background: paletteRoles.c1.hex }"></div>
                  <div class="p12-s3" :style="{ background: paletteRoles.c2.hex }"></div>
                </div>

                <span class="p12-top">HUIJING · ORIENTAL COLOR BIENNALE</span>

                <div class="p12-mid">
                  <span class="p12-num">NO.01 / {{ paletteRoles.c0.dynasty }}</span>
                  <strong
                    :class="{ 'is-long': paletteRoles.c0.name.length >= 4 }"
                    :style="{ color: paletteRoles.c0Ink }"
                  >
                    {{ paletteRoles.c0.name }}
                  </strong>
                  <p>“{{ paletteRoles.c0.poem }}”</p>
                </div>

                <div class="p12-bot">
                  <span
                    v-for="c in store.favoriteColors.slice(0, 4)"
                    :key="c.id"
                  >
                    {{ c.hex.toUpperCase() }}
                  </span>
                </div>
              </div>
            </div>

            <!-- 场景 B：色卡构成（方案 14 · 现代画廊大字出血 + 宣纸诗签 + 三辅色卡） -->
            <div v-else-if="previewScene === 'swatch'" key="swatch" class="mock-swatch">
              <div class="swatch-gallery-sheet">
                <div
                  class="p14-hero"
                  :style="{ background: paletteRoles.c0.hex, color: paletteRoles.on0 }"
                >
                  <span class="p14-kicker">HUIJING · 2026</span>
                  <span
                    class="p14-giant-char"
                    :style="{ color: paletteRoles.giantCharColor }"
                    aria-hidden="true"
                  >
                    {{ paletteRoles.c0.name.slice(0, 1) }}
                  </span>
                  <span class="p14-hex">{{ paletteRoles.c0.hex.toUpperCase() }}</span>
                </div>

                <div class="p14-side">
                  <div class="p14-info">
                    <div>
                      <strong
                        :class="{ 'is-long': paletteRoles.c0.name.length >= 4 }"
                        :style="{ color: paletteRoles.c0Ink }"
                      >
                        {{ paletteRoles.c0.name }}
                      </strong>
                      <span class="p14-py">
                        {{ paletteRoles.c0.pinyin }} · {{ paletteRoles.c0.dynasty }}
                      </span>
                    </div>
                    <p>“{{ paletteRoles.c0.poem }}”</p>
                  </div>

                  <div class="p14-swatches">
                    <div
                      v-for="(item, idx) in [
                        { c: paletteRoles.c1, on: paletteRoles.on1 },
                        { c: paletteRoles.c2, on: paletteRoles.on2 },
                        { c: paletteRoles.c3, on: paletteRoles.on3 }
                      ]"
                      :key="idx"
                      class="p14-sw-cell"
                      :style="{ background: item.c.hex, color: item.on }"
                    >
                      <b>{{ item.c.name }}</b>
                      <code>{{ item.c.hex.toUpperCase() }}</code>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 场景 B：现代网页配色（四栏 Bento 设计系统规范卡片） -->
            <div v-else-if="previewScene === 'web'" key="web" class="mock-web-stage">
              <div class="ds-bento-board">
                <!-- 第 1 列：4 张色阶卡（含 11 级明暗色带） -->
                <div class="ds-col-scales">
                  <div
                    v-for="scale in paletteRoles.dsScales"
                    :key="scale.role"
                    class="ds-scale-card"
                  >
                    <div
                      class="dsc-top"
                      :style="{ background: scale.hex, color: scale.on }"
                    >
                      <span class="dsc-role">{{ scale.role }}</span>
                      <code class="dsc-hex">{{ scale.hex.toUpperCase() }}</code>
                    </div>
                    <div class="dsc-ramp">
                      <span
                        v-for="(stepHex, idx) in scale.ramp"
                        :key="idx"
                        :style="{ background: stepHex }"
                      ></span>
                    </div>
                  </div>
                </div>

                <!-- 第 2 列：3 张字体层级规范卡（Headline / Body / Label） -->
                <div class="ds-col-3">
                  <div class="ds-card ds-type-card">
                    <div class="dst-head">
                      <span>Headline</span>
                      <span>Serif</span>
                    </div>
                    <div class="dst-aa is-serif" :style="{ color: paletteRoles.c0Ink }">Aa</div>
                  </div>

                  <div class="ds-card ds-type-card">
                    <div class="dst-head">
                      <span>Body</span>
                      <span>Sans</span>
                    </div>
                    <div class="dst-aa is-sans">Aa</div>
                  </div>

                  <div class="ds-card ds-type-card">
                    <div class="dst-head">
                      <span>Label</span>
                      <span>Mono</span>
                    </div>
                    <div class="dst-aa is-mono" :style="{ color: paletteRoles.c1Ink }">Aa</div>
                  </div>
                </div>

                <!-- 第 3 列：按钮矩阵 + 进度条组 + 双小卡 -->
                <div class="ds-col-3">
                  <div class="ds-card ds-btn-card">
                    <div class="ds-btn-grid">
                      <span
                        class="ds-uibtn"
                        :style="{ background: paletteRoles.c0.hex, color: paletteRoles.on0 }"
                      >
                        Primary
                      </span>
                      <span
                        class="ds-uibtn"
                        :style="{ background: paletteRoles.c0SoftBg, color: paletteRoles.c0Ink }"
                      >
                        Secondary
                      </span>
                      <span
                        class="ds-uibtn"
                        :style="{ background: paletteRoles.c1.hex, color: paletteRoles.on1 }"
                      >
                        Inverted
                      </span>
                      <span
                        class="ds-uibtn is-outlined"
                        :style="{ color: paletteRoles.c2Ink, borderColor: paletteRoles.c2Ink }"
                      >
                        Outlined
                      </span>
                    </div>
                  </div>

                  <div class="ds-card ds-bars-card">
                    <div class="ds-track">
                      <span :style="{ width: '72%', background: paletteRoles.c0.hex }"></span>
                    </div>
                    <div class="ds-track">
                      <span :style="{ width: '88%', background: paletteRoles.c1.hex }"></span>
                    </div>
                    <div class="ds-track">
                      <span :style="{ width: '56%', background: paletteRoles.c2.hex }"></span>
                    </div>
                  </div>

                  <div class="ds-split-row">
                    <div class="ds-card ds-center-card">
                      <span
                        class="ds-icon-sq"
                        :style="{ background: paletteRoles.c2DeepBg, color: paletteRoles.c2BrightFg }"
                        aria-hidden="true"
                      >
                        <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11.5 2.5l2 2L5 13H3v-2l8.5-8.5z"/></svg>
                      </span>
                    </div>
                    <div class="ds-card ds-center-card">
                      <span
                        class="ds-label-chip"
                        :style="{ background: paletteRoles.c3.hex, color: paletteRoles.on3 }"
                      >
                        <svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11.5 2.5l2 2L5 13H3v-2l8.5-8.5z"/></svg>
                        <span>Label</span>
                      </span>
                    </div>
                  </div>
                </div>

                <!-- 第 4 列：搜索框 + 悬浮导航胶囊 + 四枚功能图标徽章 -->
                <div class="ds-col-3">
                  <div class="ds-card ds-center-card">
                    <div class="ds-search-mock">
                      <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/></svg>
                      <span>Search</span>
                    </div>
                  </div>

                  <div class="ds-card ds-center-card">
                    <div class="ds-nav-dock">
                      <span
                        class="ds-nav-active"
                        :style="{ background: paletteRoles.c0.hex, color: paletteRoles.on0 }"
                        aria-hidden="true"
                      >
                        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 7.5L8 3l5.5 4.5V13a.8.8 0 0 1-.8.8H3.3a.8.8 0 0 1-.8-.8V7.5z"/></svg>
                      </span>
                      <span class="ds-nav-muted" aria-hidden="true">
                        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="7" cy="7" r="4.2"/><path d="M10.3 10.3L13.5 13.5"/></svg>
                      </span>
                      <span class="ds-nav-muted" aria-hidden="true">
                        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="5.5" r="2.5"/><path d="M3.5 13.2a4.5 4.5 0 0 1 9 0"/></svg>
                      </span>
                    </div>
                  </div>

                  <div class="ds-card ds-center-card">
                    <div class="ds-micro-badges">
                      <span :style="{ background: paletteRoles.c0.hex, color: paletteRoles.on0 }" aria-hidden="true">
                        <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>
                      </span>
                      <span :style="{ background: paletteRoles.c1.hex, color: paletteRoles.on1 }" aria-hidden="true">
                        <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3l5 9.5H3L8 3z"/></svg>
                      </span>
                      <span :style="{ background: paletteRoles.c2.hex, color: paletteRoles.on2 }" aria-hidden="true">
                        <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l5-5h4.5V8l-5 5L3 8.5z"/></svg>
                      </span>
                      <span :style="{ background: paletteRoles.c3.hex, color: paletteRoles.on3 }" aria-hidden="true">
                        <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 4.5h9M6 4.5V3h4v1.5M5 4.5l.6 8.5h4.8l.6-8.5"/></svg>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 场景 C：金笺流霞 · 宣纸压纹垂坠文创书签 -->
            <div
              v-else
              key="bookmark"
              class="mock-bookmarks"
              :style="{ background: paletteRoles.bookmarkStageBg }"
            >
              <div class="hanging-stage">
                <div
                  v-for="(c, i) in store.favoriteColors.slice(0, 3)"
                  :key="c.id"
                  class="mist-bookmark"
                  :class="[
                    isLightColor(c.hex, 0.52) ? 'is-light' : 'is-dark',
                    `hang-${i}`
                  ]"
                  :style="{
                    background: `linear-gradient(170deg, ${mixHex(bookmarkCompanionHex(i), '#faf6ee', 0.32)} 0%, ${c.hex} 46%, ${mixHex(c.hex, bookmarkAccentHex(i), 0.28)} 100%)`
                  }"
                >
                  <span class="hang-thread" :style="{ background: c.hex }"></span>
                  <div class="mist-inner-frame"></div>

                  <div class="mist-content">
                    <span class="mist-eyelet"></span>
                    <div class="mist-center-seal">
                      <span class="mist-name" :class="{ 'is-long': c.name.length >= 4 }">{{ c.name }}</span>
                      <span class="mist-dynasty-vert">{{ c.dynasty }}</span>
                    </div>
                    <div class="mist-lower">
                      <span class="mist-rule"></span>
                      <span class="mist-pinyin">{{ c.pinyin }}</span>
                      <span class="mist-hex">{{ c.hex.toUpperCase() }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Transition>
        </section>

        <!-- 右：古籍乌丝栏 · 宣纸色谱笺纸风代码导出 -->
        <section class="sheet-card">
          <div class="sheet-tabs-bar">
            <div class="underline-tabs">
              <button
                v-for="fmt in formats"
                :key="fmt.key"
                class="u-tab"
                :class="{ active: tokenFormat === fmt.key }"
                @click="tokenFormat = fmt.key"
              >
                {{ fmt.label }}
              </button>
            </div>

            <div class="sheet-bar-right">
              <div class="naming-switch" title="切换变量命名方式">
                <button
                  class="nm-btn"
                  :class="{ active: namingMode === 'pinyin' }"
                  @click="namingMode = 'pinyin'"
                >
                  拼音
                </button>
                <button
                  class="nm-btn"
                  :class="{ active: namingMode === 'semantic' }"
                  @click="namingMode = 'semantic'"
                >
                  语义
                </button>
              </div>
              <span class="sheet-filename">{{ activeFormatMeta.file }}</span>
            </div>
          </div>

          <div class="sheet-code-body">
            <div
              v-for="line in codeLines"
              :key="line.no"
              class="sheet-line"
            >
              <span class="sheet-no">{{ String(line.no).padStart(2, '0') }}</span>
              <button
                v-if="isCopyableLine(line)"
                type="button"
                class="sheet-code-btn"
                title="点击复制此行"
                :aria-label="`复制第 ${line.no} 行代码`"
                @click="copySingleLine(line)"
              >
                <code class="sheet-code">
                  <span
                    v-for="(tk, ti) in line.tokens"
                    :key="ti"
                    :class="`tk-${tk.type}`"
                  >{{ tk.text }}</span>
                </code>
              </button>
              <code v-else class="sheet-code">
                <span
                  v-for="(tk, ti) in line.tokens"
                  :key="ti"
                  :class="`tk-${tk.type}`"
                >{{ tk.text }}</span>
              </code>
              <button
                v-if="line.hex"
                type="button"
                class="sheet-swatch-right"
                data-keep-dock
                :style="{ background: line.hex }"
                :title="line.color ? `点击试色「${line.color.name}」` : line.hex"
                :aria-label="line.color ? `试色「${line.color.name}」` : `试色 ${line.hex}`"
                @click.stop="line.color && store.applyTheme(line.color)"
              ></button>
            </div>
          </div>

          <div class="sheet-footer">
            <button
              class="btn btn-primary"
              :class="{ 'copied-ok': justCopied }"
              style="flex: 1"
              @click="copyTokens"
            >
              {{ justCopied ? '✓ 已复制至剪贴板' : `复制 ${activeFormatMeta.label} 代码` }}
            </button>
            <button class="btn btn-outline" @click="downloadTokens">下载源码</button>
            <button
              class="text-danger-btn"
              :class="{ 'is-confirming': confirmClear }"
              @click="handleClearFavorites"
            >
              {{ confirmClear ? '确认清空？' : '清空' }}
            </button>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.curator-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 14px;
  margin-bottom: 18px;
}

.head-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.btn-active-panel {
  border-color: var(--seal-red);
  color: var(--seal-red);
  background: rgba(156, 75, 65, 0.08);
}

.quick-add-tray,
.presets-tray {
  margin-bottom: 20px;
}

.tray-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 10px;
}

.tray-cats {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.tray-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-height: 150px;
  overflow-y: auto;
}

.tray-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px 4px 7px;
  border-radius: 999px;
  border: 1px solid var(--border-soft);
  background: var(--bg-paper);
  color: var(--ink-primary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.tray-chip:hover {
  border-color: var(--border-ink);
}

.tray-chip.selected {
  border-color: var(--seal-red);
  background: rgba(156, 75, 65, 0.12);
  color: var(--seal-red);
  font-weight: 600;
}

.tray-dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 1px solid rgba(58, 47, 40, 0.35);
}

.tray-check {
  font-size: 10px;
}

.presets-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.preset-card {
  padding: 12px;
  border-radius: var(--radius);
  border: 1px solid var(--border-soft);
  background: var(--bg-paper);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 9px;
}

.preset-strip {
  display: flex;
  height: 36px;
  border-radius: 4px;
  overflow: hidden;
  border: 1px solid var(--border-ink);
}

.preset-strip span {
  flex: 1;
}

.preset-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}

.preset-title-row strong {
  font-family: var(--font-serif);
  font-size: 15px;
}

.preset-scene {
  font-size: 10.5px;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--bg-silk);
  border: 1px solid var(--border-soft);
  color: var(--ink-secondary);
}

.preset-meta p {
  font-size: 11.5px;
  color: var(--ink-secondary);
  margin-top: 3px;
  line-height: 1.5;
}

.preset-acts {
  display: flex;
  gap: 6px;
}

.preset-append-btn {
  border-color: var(--border-ink);
  color: var(--ink-primary);
  font-weight: 500;
}

.preset-replace-btn {
  color: var(--ink-muted);
}

.preset-replace-btn.is-confirming {
  border-color: var(--seal-red);
  background: var(--seal-red);
  color: #faf6f0;
  font-weight: 600;
}

.fallback-notice {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(156, 75, 65, 0.1);
  color: var(--seal-red);
}

@media (max-width: 900px) {
  .presets-grid {
    grid-template-columns: 1fr;
  }
}

.empty-board {
  text-align: center;
  padding: 58px 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.empty-board h3 {
  font-family: var(--font-serif);
  font-size: 24px;
}

.empty-board p {
  color: var(--ink-secondary);
  font-size: 14px;
}

/* 1. 折扇式色谱长笺主画幅 */
.slips-frame {
  display: flex;
  min-height: 218px;
  border-radius: var(--radius);
  border: 1.5px solid var(--border-ink);
  box-shadow: var(--shadow-editorial);
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: thin;
  scrollbar-color: #c7b9a6 transparent;
  margin-bottom: 24px;
}

.slip-move-move {
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

.color-slip {
  position: relative;
  overflow: hidden;
  flex: 1;
  min-width: 110px;
  padding: 14px 14px 12px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: flex 0.28s cubic-bezier(0.22, 1, 0.36, 1);
  border-right: 1px solid rgba(58, 47, 40, 0.22);
}

.color-slip:last-child {
  border-right: none;
}

.color-slip:hover,
.color-slip:focus-within {
  flex: 1.48;
}

.color-slip.is-dark {
  color: #faf6f0;
}

.color-slip.is-light {
  color: #2c231e;
}

.slip-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}

.role-tag {
  font-size: 11px;
  font-weight: 600;
  opacity: 0.86;
  white-space: nowrap;
}

/* 右上角无框极简操作项（无外框，单键触碰浮现毛玻璃微光） */
.slip-ghost-bar {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.color-slip:hover .slip-ghost-bar,
.color-slip:focus-within .slip-ghost-bar {
  opacity: 1;
}

.ghost-act {
  height: 24px;
  min-width: 24px;
  padding: 0 5px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  font-size: 11.5px;
  opacity: 0.78;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background 0.18s ease, opacity 0.18s ease, backdrop-filter 0.18s ease;
}

.ghost-txt {
  padding: 0 8px;
  font-weight: 500;
  letter-spacing: 0.5px;
}

.ghost-act:hover {
  opacity: 1;
  background: rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(8px);
}

.color-slip.is-light .ghost-act:hover {
  background: rgba(58, 47, 40, 0.12);
}

.ghost-del:hover {
  background: rgba(176, 48, 44, 0.85) !important;
  color: #faf6f0 !important;
}

.slip-mid {
  display: block;
  color: inherit;
  text-decoration: none;
  border-radius: 4px;
  cursor: pointer;
  margin: 14px 0;
}

.slip-name {
  font-family: var(--font-serif);
  font-size: 26px;
  font-weight: 700;
  letter-spacing: 2px;
  line-height: 1.2;
}

.slip-pinyin {
  font-size: 11px;
  opacity: 0.8;
  margin-top: 2px;
}

.slip-bottom {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 6px;
  width: 100%;
  text-align: left;
  background: transparent;
  color: inherit;
  border: none;
  font-size: 11px;
  cursor: pointer;
  padding: 8px 0 0;
  border-top: 1px dashed currentColor;
  opacity: 0.88;
}

.slip-bottom code {
  font-family: Consolas, monospace;
  font-size: 12px;
}

.slip-dynasty {
  font-size: 10px;
  opacity: 0.82;
}

/* 2. 双栏工作区 */
.studio-spread {
  display: grid;
  grid-template-columns: 1.08fr 0.92fr;
  gap: 22px;
  align-items: stretch;
}

.preview-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.panel-header h3 {
  font-family: var(--font-serif);
  font-size: 19px;
}

.scene-switch {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

/* 场景 A：展览海报（方案 12 · 错位阶梯纯色块） */
.mock-poster,
.mock-swatch {
  height: 336px;
  padding: 0;
  border-radius: var(--radius);
  background: transparent;
  border: none;
  display: flex;
  align-items: stretch;
  justify-content: center;
}

.poster-step-sheet {
  flex: 1;
  border-radius: var(--radius);
  overflow: hidden;
  position: relative;
  background: #f8f5ee;
  border: 1px solid rgba(58, 47, 40, 0.16);
  padding: 20px 24px;
  box-shadow: 0 6px 18px rgba(38, 30, 24, 0.08);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.p12-steps {
  position: absolute;
  right: 20px;
  top: 20px;
  bottom: 20px;
  width: 44%;
}

.p12-s1,
.p12-s2,
.p12-s3 {
  position: absolute;
  border-radius: 3px;
  transition: background-color 0.28s ease;
}

.p12-s1 {
  left: 0;
  top: 0;
  width: 64%;
  height: 68%;
}

.p12-s2 {
  right: 0;
  top: 24%;
  width: 52%;
  height: 52%;
  box-shadow: 0 10px 22px rgba(0, 0, 0, 0.14);
}

.p12-s3 {
  left: 16%;
  bottom: 0;
  width: 46%;
  height: 24%;
}

.p12-top {
  position: relative;
  z-index: 2;
  font-family: Consolas, monospace;
  font-size: 9.5px;
  letter-spacing: 2px;
  color: var(--ink-muted);
}

.p12-mid {
  position: relative;
  z-index: 2;
  max-width: 54%;
}

.p12-num {
  font-family: Consolas, monospace;
  font-size: 11px;
  letter-spacing: 2px;
  color: var(--ink-secondary);
  opacity: 0.78;
}

.p12-mid strong {
  display: block;
  font-family: var(--font-serif);
  font-size: 36px;
  letter-spacing: 4px;
  line-height: 1.15;
  margin: 6px 0;
}

.p12-mid strong.is-long {
  font-size: 29px;
  letter-spacing: 2px;
}

.p12-mid p {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 12.5px;
  color: #5c4f45;
  line-height: 1.65;
}

.p12-bot {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-family: Consolas, monospace;
  font-size: 10px;
  color: var(--ink-muted);
}

/* 场景 B：色卡构成（方案 14 · 现代画廊大字出血 + 宣纸诗签 + 三辅色卡） */
.swatch-gallery-sheet {
  flex: 1;
  border-radius: var(--radius);
  overflow: hidden;
  background: #faf7f0;
  border: 1px solid rgba(58, 47, 40, 0.16);
  box-shadow: 0 6px 18px rgba(38, 30, 24, 0.08);
  display: grid;
  grid-template-columns: 1.12fr 0.88fr;
}

.p14-hero {
  position: relative;
  overflow: hidden;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: background-color 0.28s ease, color 0.28s ease;
}

.p14-kicker,
.p14-hex {
  position: relative;
  z-index: 2;
  font-family: Consolas, monospace;
  font-size: 9.5px;
  letter-spacing: 1.8px;
  opacity: 0.86;
}

.p14-giant-char {
  position: absolute;
  right: -14px;
  bottom: -24px;
  font-family: var(--font-serif);
  font-size: 192px;
  font-weight: 700;
  line-height: 0.88;
  opacity: 0.92;
  pointer-events: none;
  user-select: none;
}

.p14-side {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.p14-info {
  flex: 1.18;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
}

.p14-info strong {
  display: block;
  font-family: var(--font-serif);
  font-size: 24px;
  letter-spacing: 3px;
  line-height: 1.2;
}

.p14-info strong.is-long {
  font-size: 20px;
  letter-spacing: 1.5px;
}

.p14-py {
  display: block;
  font-size: 10px;
  color: var(--ink-muted);
  letter-spacing: 1px;
  margin-top: 3px;
}

.p14-info p {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 11.5px;
  color: #5c4f45;
  line-height: 1.6;
}

.p14-swatches {
  flex: 0.85;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.p14-sw-cell {
  padding: 8px 7px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;
  transition: background-color 0.28s ease;
}

.p14-sw-cell b {
  font-family: var(--font-serif);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.p14-sw-cell code {
  font-family: Consolas, monospace;
  font-size: 8.5px;
  opacity: 0.88;
}

/* 场景 B：现代网页配色（四栏 Bento 设计系统规范卡片） */
.mock-web-stage {
  height: 336px;
  padding: 14px;
  border-radius: var(--radius);
  background-color: #f6f3ed;
  background-image: radial-gradient(rgba(58, 47, 40, 0.22) 1px, transparent 1px);
  background-size: 16px 16px;
  border: 1px solid rgba(58, 47, 40, 0.14);
  display: flex;
  align-items: stretch;
  justify-content: center;
}

.ds-bento-board {
  flex: 1;
  padding: 8px;
  border-radius: 12px;
  background: #e5e0d7;
  display: grid;
  grid-template-columns: 1.12fr 0.92fr 1.08fr 1.02fr;
  gap: 7px;
}

.ds-col-scales {
  display: grid;
  grid-template-rows: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.ds-scale-card {
  border-radius: 8px;
  overflow: hidden;
  background: #faf8f4;
  box-shadow: 0 1px 2px rgba(34, 26, 20, 0.08);
  display: flex;
  flex-direction: column;
}

.dsc-top {
  flex: 1.55;
  padding: 6px 8px;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 4px;
  font-size: 9px;
  transition: background-color 0.28s ease;
}

.dsc-role {
  font-weight: 600;
  letter-spacing: 0.2px;
}

.dsc-hex {
  font-family: Consolas, monospace;
  font-size: 8.5px;
  opacity: 0.88;
}

.dsc-ramp {
  flex: 1;
  display: flex;
}

.dsc-ramp span {
  flex: 1;
}

.ds-col-3 {
  display: grid;
  grid-template-rows: repeat(3, minmax(0, 1fr));
  gap: 7px;
}

.ds-card {
  border-radius: 9px;
  background: #f9f7f3;
  padding: 9px 10px;
  box-shadow: 0 1px 2px rgba(34, 26, 20, 0.06);
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ds-type-card {
  justify-content: space-between;
}

.dst-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 8.5px;
  color: #8f8478;
  font-family: Consolas, monospace;
}

.dst-aa {
  font-size: 38px;
  line-height: 0.95;
  text-align: right;
  color: #241c17;
  padding-right: 2px;
}

.dst-aa.is-serif {
  font-family: var(--font-serif);
  font-weight: 700;
}

.dst-aa.is-sans {
  font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
  font-weight: 500;
}

.dst-aa.is-mono {
  font-family: Consolas, "Courier New", monospace;
  font-weight: 500;
}

.ds-btn-card {
  justify-content: center;
  padding: 8px;
}

.ds-btn-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px;
}

.ds-uibtn {
  padding: 6px 4px;
  border-radius: 4px;
  font-family: Consolas, monospace;
  font-size: 8.5px;
  font-weight: 600;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: background-color 0.25s ease;
}

.ds-uibtn.is-outlined {
  background: transparent;
  border: 1px solid;
  padding: 5px 3px;
}

.ds-bars-card {
  justify-content: center;
  gap: 8px;
  padding: 10px;
}

.ds-track {
  height: 5px;
  border-radius: 999px;
  background: rgba(58, 47, 40, 0.1);
  overflow: hidden;
}

.ds-track span {
  display: block;
  height: 100%;
  border-radius: 999px;
  transition: background-color 0.28s ease;
}

.ds-split-row {
  display: grid;
  grid-template-columns: 0.85fr 1.15fr;
  gap: 7px;
}

.ds-center-card {
  align-items: center;
  justify-content: center;
  padding: 8px;
}

.ds-icon-sq {
  width: 28px;
  height: 28px;
  border-radius: 5px;
  display: grid;
  place-items: center;
}

.ds-label-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 8px;
  border-radius: 4px;
  font-family: Consolas, monospace;
  font-size: 9px;
  font-weight: 600;
}

.ds-search-mock {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 9px;
  border-radius: 5px;
  background: #efece6;
  border: 1px solid rgba(58, 47, 40, 0.08);
  color: #8c8075;
  font-family: Consolas, monospace;
  font-size: 9.5px;
}

.ds-nav-dock {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border-radius: 999px;
  background: #efece6;
}

.ds-nav-active {
  width: 24px;
  height: 24px;
  border-radius: 5px;
  display: grid;
  place-items: center;
}

.ds-nav-muted {
  width: 22px;
  height: 22px;
  display: grid;
  place-items: center;
  color: #6b6057;
}

.ds-micro-badges {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
}

.ds-micro-badges span {
  width: 22px;
  height: 22px;
  border-radius: 4px;
  display: grid;
  place-items: center;
}

/* 场景 C：动态色单生成的山河晕染文创书签 */
.mock-bookmarks {
  height: 336px;
  padding: 0 20px 22px;
  border-radius: var(--radius);
  border: 1px solid rgba(58, 47, 40, 0.16);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  overflow: hidden;
  transition: background 0.35s ease;
}

.hanging-stage {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  gap: 24px;
  width: 100%;
}

.mist-bookmark {
  position: relative;
  width: 126px;
  height: 252px;
  border-radius: 6px;
  overflow: visible;
  box-shadow: 0 16px 30px rgba(45, 36, 28, 0.2), inset 0 0 0 1px rgba(255, 255, 255, 0.26);
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

.hang-0 {
  margin-top: 38px;
}

.hang-1 {
  margin-top: 22px;
}

.hang-2 {
  margin-top: 46px;
}

.mist-bookmark:hover {
  transform: translateY(-6px);
}

.mist-bookmark.is-dark {
  color: #faf6f0;
}

.mist-bookmark.is-light {
  color: #2b221d;
}

.hang-thread {
  position: absolute;
  bottom: calc(100% - 14px);
  left: 50%;
  transform: translateX(-50%);
  width: 1.5px;
  height: 60px;
  opacity: 0.72;
  pointer-events: none;
}

.mist-inner-frame {
  position: absolute;
  inset: 7px;
  border-radius: 3px;
  border: 1px solid currentColor;
  opacity: 0.24;
  pointer-events: none;
}

.mist-center-seal {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  gap: 6px;
}

.mist-dynasty-vert {
  writing-mode: vertical-rl;
  font-size: 10px;
  letter-spacing: 2px;
  opacity: 0.72;
  padding-top: 2px;
}

.mist-content {
  position: relative;
  z-index: 2;
  height: 100%;
  padding: 12px 10px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
}

.mist-eyelet {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #ede5d6;
  box-shadow: 0 0 0 1.5px rgba(212, 178, 106, 0.9), 0 2px 4px rgba(0, 0, 0, 0.28);
}

.mist-lower {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.mist-name {
  writing-mode: vertical-rl;
  font-family: var(--font-serif);
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 6px;
  line-height: 1;
}

.mist-name.is-long {
  font-size: 18px;
  letter-spacing: 2.5px;
}

.mist-pinyin {
  font-size: 9.5px;
  letter-spacing: 0.8px;
  opacity: 0.78;
}

.mist-rule {
  width: 20px;
  height: 1px;
  background: currentColor;
  opacity: 0.4;
}

.mist-hex {
  font-family: Consolas, monospace;
  font-size: 9.5px;
  letter-spacing: 0.8px;
  opacity: 0.85;
}

/* 右侧：宣纸乌丝栏色谱笺纸 */
.sheet-card {
  background: #f5efe4;
  border: 1.5px solid var(--border-ink);
  border-radius: var(--radius);
  box-shadow: var(--shadow-editorial);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.sheet-tabs-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0 14px;
  background: #ede5d6;
  border-bottom: 1.5px solid var(--border-ink);
}

.sheet-bar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.naming-switch {
  display: inline-flex;
  background: rgba(58, 47, 40, 0.08);
  border: 1px solid rgba(58, 47, 40, 0.22);
  border-radius: 999px;
  padding: 2px;
}

.nm-btn {
  border: none;
  background: transparent;
  color: var(--ink-secondary);
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.16s ease;
}

.nm-btn.active {
  background: var(--border-ink);
  color: #faf6f0;
  font-weight: 600;
}

.underline-tabs {
  display: flex;
  gap: 4px;
}

.u-tab {
  border: none;
  background: transparent;
  color: var(--ink-secondary);
  font-size: 13px;
  font-weight: 500;
  padding: 12px 9px 10px;
  border-bottom: 2.5px solid transparent;
  cursor: pointer;
  transition: all 0.18s ease;
}

.u-tab:hover {
  color: var(--ink-primary);
}

.u-tab.active {
  color: var(--seal-red);
  font-weight: 700;
  border-bottom-color: var(--seal-red);
}

.sheet-filename {
  font-family: Consolas, monospace;
  font-size: 11px;
  color: var(--ink-muted);
}

.sheet-code-body {
  background: #faf6ee;
  flex: 0 0 318px;
  height: 318px;
  min-height: 318px;
  max-height: 318px;
  overflow: auto;
  padding: 8px 0;
  font-family: Consolas, "Courier New", monospace;
  font-size: 12.5px;
  color: #362c25;
  scrollbar-width: thin;
  scrollbar-color: #c7b9a6 transparent;
}

.sheet-code-body::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.sheet-code-body::-webkit-scrollbar-button {
  display: none;
  width: 0;
  height: 0;
}

.sheet-code-body::-webkit-scrollbar-track {
  background: transparent;
}

.sheet-code-body::-webkit-scrollbar-thumb {
  background: #c7b9a6;
  border-radius: 999px;
}

.sheet-code-body::-webkit-scrollbar-thumb:hover {
  background: #a99884;
}

.sheet-line {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 3px 14px;
  line-height: 1.75;
  border-bottom: 1px solid rgba(58, 47, 40, 0.055);
  white-space: pre;
  transition: background 0.15s ease;
}

.sheet-line:hover,
.sheet-line:focus-within {
  background: rgba(156, 75, 65, 0.065);
}

.sheet-line:last-child {
  border-bottom: none;
}

.sheet-no {
  font-size: 10.5px;
  color: #b0a293;
  user-select: none;
  width: 20px;
  text-align: right;
  flex-shrink: 0;
}

.sheet-code-btn {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  padding: 0;
  margin: 0;
  text-align: left;
  font-family: inherit;
  font-size: inherit;
  line-height: inherit;
  color: inherit;
  cursor: pointer;
  border-radius: 3px;
}

.sheet-code {
  flex: 1;
  font-family: inherit;
}

/* 敦煌低饱和语法高亮 */
.tk-key {
  color: #2b5476;
  font-weight: 600;
}

.tk-hex,
.tk-val {
  color: #9c4b41;
}

.tk-comment {
  color: #5b7c65;
  font-style: italic;
}

.tk-kw {
  color: #8b5a2b;
  font-weight: 600;
}

.tk-punct {
  color: #8c7e71;
}

.sheet-swatch-right {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1.5px solid rgba(58, 47, 40, 0.4);
  flex-shrink: 0;
  cursor: pointer;
  transition: transform 0.18s ease;
}

.sheet-swatch-right:hover {
  transform: scale(1.25);
}

.copied-ok {
  background: #3d8e6b !important;
  border-color: var(--border-ink) !important;
}

.sheet-footer {
  padding: 14px 16px;
  background: #f2eadc;
  border-top: 1px dashed var(--border-soft);
  display: flex;
  align-items: center;
  gap: 8px;
}

.text-danger-btn {
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-muted);
  font-size: 12px;
  padding: 6px 8px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.18s ease;
}

.text-danger-btn:hover {
  color: var(--seal-red);
}

.text-danger-btn.is-confirming {
  background: var(--seal-red);
  color: #faf6f0;
  border-color: var(--border-ink);
  font-weight: 600;
}

.scene-fade-enter-active {
  transition: opacity 0.15s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.15s cubic-bezier(0.22, 1, 0.36, 1);
}

.scene-fade-leave-active {
  transition: opacity 0.1s ease;
}

.scene-fade-enter-from {
  opacity: 0;
  transform: translateY(3px);
}

.scene-fade-leave-to {
  opacity: 0;
}

@media (hover: none) {
  .slip-ghost-bar {
    opacity: 1;
  }
}

@media (max-width: 960px) {
  .studio-spread,
  .publish-strip {
    grid-template-columns: 1fr;
  }
  .slips-frame {
    flex-direction: column;
    overflow-x: hidden;
  }
  .color-slip {
    border-right: none;
    border-bottom: 1px solid rgba(58, 47, 40, 0.22);
  }
  .slip-ghost-bar {
    opacity: 1;
  }
}

@media (max-width: 640px) {
  .preview-panel {
    min-width: 0;
  }
  .mock-web-stage {
    height: auto;
    min-height: 336px;
    padding: 10px;
  }
  .ds-bento-board {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .mock-bookmarks {
    padding: 0 10px 18px;
  }
  .hanging-stage {
    gap: 10px;
  }
  .mist-bookmark {
    flex: 1;
    min-width: 0;
    width: auto;
    max-width: 112px;
    height: 248px;
  }
  .mist-name {
    font-size: 20px;
    letter-spacing: 4px;
  }
  .mist-name.is-long {
    font-size: 16px;
    letter-spacing: 2px;
  }
}
</style>
