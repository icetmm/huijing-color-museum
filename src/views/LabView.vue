<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { COLORS, getColorById } from '@/data/colors'
import {
  hexToRgb,
  rgbToHex,
  rgbToHsl,
  contrastRatio,
  evaluateWcag,
  isLightColor,
  findNearestTraditionalColor
} from '@/utils/colorMath'
import { drawPoeticSample, matchCanvasToTraditionalColors } from '@/utils/kmeans'
import { useThemeStore } from '@/stores/themeStore'
import CustomSelect from '@/components/CustomSelect.vue'

const router = useRouter()
const store = useThemeStore()

const colorSelectOptions = COLORS.map((c) => ({
  value: c.id,
  label: `${c.name} · ${c.hex.toUpperCase()}`,
  hex: c.hex
}))

// ==================== 1. 以图寻中国色 ====================
const extractCanvasRef = ref(null)
const fileInputRef = ref(null)
const activePreset = ref('palace')
const extractedMatches = ref([])
const loadingImage = ref(false)
const isDragOver = ref(false)
const pickedSample = ref(null) // { xPct, yPct, sourceHex, matched, similarity }
let imageLoadToken = 0

const presets = [
  { key: 'palace', label: '故宫雪霁', url: './samples/lab_palace.jpg' },
  { key: 'hanfu', label: '宋韵汉服', url: './samples/lab_hanfu.jpg' },
  { key: 'ruihe', label: '宋画瑞鹤', url: './samples/lab_ruihe.jpg' }
]

function analyzeCanvas() {
  if (!extractCanvasRef.value) return
  extractedMatches.value = matchCanvasToTraditionalColors(extractCanvasRef.value, COLORS, 5)
}

function loadPreset(key) {
  activePreset.value = key
  pickedSample.value = null
  const canvas = extractCanvasRef.value
  if (!canvas) return
  const target = presets.find((p) => p.key === key)
  if (!target) return

  const token = ++imageLoadToken
  loadingImage.value = true
  const img = new Image()
  img.onload = () => {
    if (token !== imageLoadToken) return
    const maxW = 560
    const scale = Math.min(1, maxW / img.width)
    canvas.width = Math.max(160, Math.round(img.width * scale))
    canvas.height = Math.max(100, Math.round(img.height * scale))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    analyzeCanvas()
    loadingImage.value = false
  }
  img.onerror = () => {
    if (token !== imageLoadToken) return
    drawPoeticSample(canvas, key)
    analyzeCanvas()
    loadingImage.value = false
  }
  img.src = target.url
}

function loadImageFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    store.showToast('请上传图片格式文件（JPG / PNG / WebP）')
    return
  }
  const token = ++imageLoadToken
  loadingImage.value = true
  pickedSample.value = null
  const reader = new FileReader()
  reader.onload = () => {
    const img = new Image()
    img.onload = () => {
      if (token !== imageLoadToken) return
      const canvas = extractCanvasRef.value
      if (!canvas) return
      const maxW = 520
      const scale = Math.min(1, maxW / img.width)
      canvas.width = Math.max(120, Math.round(img.width * scale))
      canvas.height = Math.max(80, Math.round(img.height * scale))
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      activePreset.value = 'custom'
      analyzeCanvas()
      loadingImage.value = false
      store.showToast('已完成画中提色与传统色匹配！')
    }
    img.onerror = () => {
      if (token !== imageLoadToken) return
      loadingImage.value = false
      store.showToast('图片解析失败，请换一张图片重试')
    }
    img.src = reader.result
  }
  reader.readAsDataURL(file)
}

function onFileSelected(e) {
  const file = e.target.files?.[0]
  if (file) loadImageFile(file)
  e.target.value = ''
}

function onCanvasDrop(e) {
  isDragOver.value = false
  const file = e.dataTransfer?.files?.[0]
  if (file) loadImageFile(file)
}

function onCanvasPickPixel(e) {
  const canvas = extractCanvasRef.value
  if (!canvas || !canvas.width || !canvas.height) return
  const rect = canvas.getBoundingClientRect()
  const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
  const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
  const px = Math.min(canvas.width - 1, Math.floor(nx * canvas.width))
  const py = Math.min(canvas.height - 1, Math.floor(ny * canvas.height))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const data = ctx.getImageData(px, py, 1, 1).data
  const rgb = { r: data[0], g: data[1], b: data[2] }
  const sourceHex = rgbToHex(rgb.r, rgb.g, rgb.b)
  const { color: matched, similarity } = findNearestTraditionalColor(rgb, COLORS)
  pickedSample.value = {
    xPct: Number((nx * 100).toFixed(2)),
    yPct: Number((ny * 100).toFixed(2)),
    sourceHex,
    matched,
    similarity
  }
}

function addAllExtractedToFav() {
  const ids = extractedMatches.value.map((m) => m.matched.id)
  if (!ids.length) return
  store.addFavoritesBatch(ids, `已将 ${ids.length} 种匹配传统色加入我的色单`)
  router.push('/tokens')
}

// ==================== 2. WCAG 2.1 可读性检测 & 色弱模拟 ====================
const fgId = ref('wujin')
const bgId = ref('chabai')
const visionMode = ref('none')

const visionModes = [
  { key: 'none', label: '正常视觉' },
  { key: 'protanopia', label: '红色弱' },
  { key: 'deuteranopia', label: '绿色弱' },
  { key: 'tritanopia', label: '蓝色弱' }
]

const fgColor = computed(() => getColorById(fgId.value))
const bgColor = computed(() => getColorById(bgId.value))
const ratio = computed(() => contrastRatio(fgColor.value.hex, bgColor.value.hex))
const wcagResult = computed(() => evaluateWcag(ratio.value))

// 当对比度不足 4.5:1 时，自动从 45 色中精选 3 个可读性优良的传统文字色供一键替换
const recommendedFgColors = computed(() => {
  if (ratio.value >= 4.5) return []
  return COLORS.filter((c) => c.id !== bgId.value && c.id !== fgId.value)
    .map((c) => ({ color: c, r: contrastRatio(c.hex, bgColor.value.hex) }))
    .filter((x) => x.r >= 4.5)
    .sort((a, b) => b.r - a.r)
    .slice(0, 3)
})

function sendToLabFg(color) {
  fgId.value = color.id
  store.showToast(`已将「${color.name}」设为下方前景文字色`)
}

function sendToLabBg(color) {
  bgId.value = color.id
  store.showToast(`已将「${color.name}」设为下方背景底色`)
}

function sendToColorCard(color) {
  cardColorId.value = color.id
  poemCustomized.value = false
  cardPoem.value = color.poem
  store.showToast(`已将「${color.name}」带入下方色卡定制`)
}

function resetCardPoem() {
  poemCustomized.value = false
  cardPoem.value = getColorById(cardColorId.value).poem
}

const swapSpin = ref(false)
function swapColors() {
  const tmp = fgId.value
  fgId.value = bgId.value
  bgId.value = tmp
  swapSpin.value = !swapSpin.value
}

// ==================== 3. 中国传统色卡 PNG 生成器 ====================
const cardCanvasRef = ref(null)
const cardColorId = ref(store.currentColor.id)
const cardPoem = ref(getColorById(store.currentColor.id).poem)
const poemCustomized = ref(false)
const cardStyle = ref('editorial')

const cardStyles = [
  { key: 'editorial', label: '敦煌杂志风' },
  { key: 'spread', label: '金笺画册风' },
  { key: 'folio', label: '三阶晕染色笺' },
  { key: 'minimal', label: '留白明信片' }
]

function onCardColorManualChange(id) {
  poemCustomized.value = false
  cardPoem.value = getColorById(id).poem
}

function onCardPoemInput() {
  poemCustomized.value = cardPoem.value.trim().length > 0
}

watch(
  () => store.currentColor.id,
  (id) => {
    if (cardColorId.value !== id) {
      cardColorId.value = id
      if (!poemCustomized.value) {
        cardPoem.value = getColorById(id).poem
      }
    }
  }
)

// 单一合并监听，避免切换色卡颜色时同步修改诗句触发两次 3x HiDPI 重绘
watch([cardColorId, cardPoem, cardStyle], () => {
  drawColorCard()
})

function mixHex(hexA, hexB, weightB) {
  const a = hexToRgb(hexA)
  const b = hexToRgb(hexB)
  const r = Math.round(a.r * (1 - weightB) + b.r * weightB)
  const g = Math.round(a.g * (1 - weightB) + b.g * weightB)
  const bl = Math.round(a.b * (1 - weightB) + b.b * weightB)
  return rgbToHex(r, g, bl)
}

function drawSealStamp(ctx, x, y, size = 34, label = '绘境') {
  ctx.save()
  ctx.fillStyle = '#9c4b41'
  ctx.beginPath()
  ctx.roundRect(x, y, size, size, 3)
  ctx.fill()
  ctx.strokeStyle = 'rgba(250, 246, 240, 0.45)'
  ctx.lineWidth = 1
  ctx.strokeRect(x + 2.5, y + 2.5, size - 5, size - 5)
  ctx.fillStyle = '#faf6f0'
  ctx.font = `700 ${Math.round(size * 0.38)}px "Songti SC", "SimSun", serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, x + size / 2, y + size / 2 + 0.5)
  ctx.restore()
}

// 按实际像素宽度智能换行，并避免标点孤立掉行
function wrapChineseText(ctx, str, maxWidth) {
  const chars = [...str]
  const lines = []
  let cur = ''
  const noStart = new Set(['，', '。', '、', '；', '：', '！', '？', '”', '’', '》', '）'])
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    const test = cur + ch
    if (ctx.measureText(test).width > maxWidth && cur.length > 0) {
      if (noStart.has(ch) && cur.length > 1) {
        // 将孤立标点留在当前行尾（轻微让位）或带上一个字到下行
        const lastChar = cur.slice(-1)
        lines.push(cur.slice(0, -1))
        cur = lastChar + ch
      } else {
        lines.push(cur)
        cur = ch
      }
    } else {
      cur = test
    }
  }
  if (cur) lines.push(cur)
  return lines
}

function drawColorCard() {
  const canvas = cardCanvasRef.value
  if (!canvas) return
  const c = getColorById(cardColorId.value)
  const rgb = hexToRgb(c.hex)
  const hsl = rgbToHsl(rgb)
  const text = cardPoem.value || c.poem
  const onColorInk = isLightColor(c.hex, 0.45) ? '#2a211c' : '#faf6f0'
  const tintLight = mixHex(c.hex, '#f8f4ec', 0.58)
  const tintSoft = mixHex(c.hex, '#f8f4ec', 0.28)
  const tintDeep = mixHex(c.hex, '#1c1714', 0.34)
  const pinyinFont = '14px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif'

  // 3x HiDPI 超清画布（1920x1200），彻底消除缩放文字模糊
  const w = 640
  const h = 400
  const dpr = 3
  canvas.width = w * dpr
  canvas.height = h * dpr
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'

  if (cardStyle.value === 'editorial') {
    // 版式一：敦煌杂志风
    ctx.fillStyle = '#f8f4ec'
    ctx.fillRect(0, 0, w, h)

    ctx.strokeStyle = '#3a2f28'
    ctx.lineWidth = 2.5
    ctx.strokeRect(14, 14, w - 28, h - 28)

    ctx.fillStyle = c.hex
    ctx.fillRect(34, 34, 236, h - 68)
    ctx.strokeStyle = '#3a2f28'
    ctx.lineWidth = 1.5
    ctx.strokeRect(34, 34, 236, h - 68)

    ctx.fillStyle = onColorInk
    ctx.font = '600 13px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(`${c.category} · ${c.source}`, 50, 62)
    ctx.font = '600 13px Consolas, monospace'
    ctx.fillText(c.hex.toUpperCase(), 50, h - 52)

    ctx.fillStyle = '#2c231e'
    ctx.font = '700 42px "Songti SC", "SimSun", serif'
    ctx.fillText(c.name, 300, 92)

    ctx.fillStyle = '#7c6f64'
    ctx.font = pinyinFont
    ctx.fillText(`${c.pinyin}  ·  ${c.dynasty}`, 302, 122)

    ctx.strokeStyle = 'rgba(58, 47, 40, 0.22)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(302, 140)
    ctx.lineTo(w - 40, 140)
    ctx.stroke()

    ctx.fillStyle = '#2c231e'
    ctx.font = '16px "Songti SC", "SimSun", serif'
    const lines = wrapChineseText(ctx, `“${text}”`, 292)
    lines.slice(0, 3).forEach((line, i) => {
      ctx.fillText(line, 302, 176 + i * 26)
    })

    ctx.fillStyle = '#5a4d44'
    ctx.font = '12.5px Consolas, monospace'
    ctx.fillText(`HEX  : ${c.hex.toUpperCase()}`, 302, 272)
    ctx.fillText(`RGB  : ${rgb.r}, ${rgb.g}, ${rgb.b}`, 302, 294)
    ctx.fillText(`HSL  : ${hsl.h}°, ${hsl.s}%, ${hsl.l}%`, 302, 316)

    ctx.fillStyle = '#7e7166'
    ctx.font = '11.5px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText('「绘境」中国传统色数字博物馆', 302, 352)

    drawSealStamp(ctx, w - 82, 42, 40, '绘境')
  } else if (cardStyle.value === 'spread') {
    // 版式二：金笺画册风（左素宣策展排版 + 右满幅东方色页与大字水印）
    ctx.fillStyle = '#faf6ee'
    ctx.fillRect(0, 0, w, h)

    const splitX = 368
    // 右侧满幅纯色画册页
    ctx.fillStyle = c.hex
    ctx.fillRect(splitX, 0, w - splitX, h)

    // 右侧右上角轻柔过渡色块装饰
    ctx.fillStyle = tintSoft
    ctx.fillRect(splitX, 0, 18, h)

    // 右侧竖排淡雅大字水印（极低不透明度，增加画册纵深感）
    ctx.save()
    ctx.fillStyle = isLightColor(c.hex, 0.45) ? 'rgba(42, 33, 28, 0.1)' : 'rgba(255, 255, 255, 0.13)'
    ctx.font = '700 76px "Songti SC", "SimSun", serif'
    ctx.textAlign = 'center'
    const chars = [...c.name]
    const startY = chars.length <= 2 ? 172 : 138
    chars.slice(0, 3).forEach((ch, idx) => {
      ctx.fillText(ch, splitX + (w - splitX) / 2 + 8, startY + idx * 82)
    })
    ctx.restore()

    // 右侧底部极简色码签
    ctx.fillStyle = onColorInk
    ctx.font = '600 12.5px Consolas, monospace'
    ctx.textAlign = 'right'
    ctx.fillText(c.hex.toUpperCase(), w - 26, h - 28)
    ctx.font = '11px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(`${c.category}系 · ${c.source}`, w - 26, 36)
    ctx.textAlign = 'left'

    // 左侧画册留白排版
    const lx = 38
    drawSealStamp(ctx, lx, 34, 30, '绘')
    ctx.fillStyle = '#7e7166'
    ctx.font = '600 11.5px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(`中国传统色  ·  ${c.dynasty}`, lx + 40, 54)

    ctx.fillStyle = '#261e19'
    ctx.font = '700 44px "Songti SC", "SimSun", serif'
    ctx.fillText(c.name, lx, 128)

    ctx.fillStyle = '#6d6056'
    ctx.font = pinyinFont
    ctx.fillText(c.pinyin, lx + 2, 156)

    // 左侧短朱砂线
    ctx.fillStyle = '#9c4b41'
    ctx.fillRect(lx, 174, 28, 2)

    // 智能换行诗句（绝不出现孤立标点）
    ctx.fillStyle = '#332923'
    ctx.font = '15.5px "Songti SC", "SimSun", serif'
    const lines = wrapChineseText(ctx, `“${text}”`, 298)
    lines.slice(0, 3).forEach((line, i) => {
      ctx.fillText(line, lx, 208 + i * 26)
    })

    // 浓淡三阶色珠条
    const tones = [
      { col: tintLight, lbl: '淡' },
      { col: c.hex, lbl: '正' },
      { col: tintDeep, lbl: '浓' }
    ]
    tones.forEach((t, i) => {
      const tx = lx + i * 74
      ctx.fillStyle = t.col
      ctx.beginPath()
      ctx.roundRect(tx, 276, 58, 12, 6)
      ctx.fill()
      ctx.strokeStyle = 'rgba(58, 47, 40, 0.2)'
      ctx.lineWidth = 0.8
      ctx.stroke()
      ctx.fillStyle = '#76695e'
      ctx.font = '10.5px "PingFang SC", "Microsoft YaHei", sans-serif'
      ctx.fillText(t.lbl, tx + 23, 304)
    })

    // 底部参数细栏
    ctx.strokeStyle = 'rgba(58, 47, 40, 0.16)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(lx, 324)
    ctx.lineTo(splitX - 30, 324)
    ctx.stroke()

    ctx.fillStyle = '#53473f'
    ctx.font = '11.5px Consolas, monospace'
    ctx.fillText(`RGB ${rgb.r}, ${rgb.g}, ${rgb.b}   ·   HSL ${hsl.h}° ${hsl.s}% ${hsl.l}%`, lx, 348)
    ctx.fillStyle = '#85776c'
    ctx.font = '11px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(`耐光评级 ${c.lightfast} / 100 · 绘境数字博物馆`, lx, 370)
  } else if (cardStyle.value === 'folio') {
    // 版式三：三阶晕染色笺（宣纸藏家色卡，呈现 正 / 淡 / 浓 三阶发色）
    ctx.fillStyle = '#faf7f0'
    ctx.fillRect(0, 0, w, h)

    const bandH = 224
    const wMain = 422
    const wLight = 114
    const wDeep = w - wMain - wLight

    ctx.fillStyle = c.hex
    ctx.fillRect(0, 0, wMain, bandH)
    ctx.fillStyle = tintLight
    ctx.fillRect(wMain, 0, wLight, bandH)
    ctx.fillStyle = tintDeep
    ctx.fillRect(wMain + wLight, 0, wDeep, bandH)

    ctx.fillStyle = 'rgba(250, 247, 240, 0.55)'
    ctx.fillRect(wMain - 0.5, 0, 1.5, bandH)
    ctx.fillRect(wMain + wLight - 0.5, 0, 1.5, bandH)

    ctx.fillStyle = onColorInk
    ctx.font = '600 11.5px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(`绘境色笺  ·  ${c.category}正色  ·  ${c.dynasty}`, 32, 36)

    ctx.font = '600 12px "Songti SC", "SimSun", serif'
    ctx.fillStyle = onColorInk
    ctx.fillText(`正色  ${c.hex.toUpperCase()}`, 32, bandH - 20)

    ctx.textAlign = 'center'
    ctx.fillStyle = isLightColor(tintLight, 0.45) ? '#2c231e' : '#f8f4ec'
    ctx.fillText('淡染', wMain + wLight / 2, bandH - 20)
    ctx.fillStyle = isLightColor(tintDeep, 0.45) ? '#2c231e' : '#f8f4ec'
    ctx.fillText('浓晕', wMain + wLight + wDeep / 2, bandH - 20)
    ctx.textAlign = 'left'

    ctx.fillStyle = '#29201b'
    ctx.font = '700 40px "Songti SC", "SimSun", serif'
    ctx.fillText(c.name, 32, 284)

    const nameW = ctx.measureText(c.name).width
    drawSealStamp(ctx, 32 + nameW + 14, 251, 30, '绘')

    ctx.fillStyle = '#6f6258'
    ctx.font = pinyinFont
    ctx.fillText(`${c.pinyin}  ·  ${c.source}`, 34, 312)

    ctx.fillStyle = '#3c322c'
    ctx.font = '14.5px "Songti SC", "SimSun", serif'
    const fLines = wrapChineseText(ctx, `“${text}”`, 368)
    fLines.slice(0, 2).forEach((line, i) => {
      ctx.fillText(line, 32, 346 + i * 22)
    })

    ctx.strokeStyle = 'rgba(58, 47, 40, 0.2)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(422, 252)
    ctx.lineTo(422, 368)
    ctx.stroke()

    ctx.fillStyle = '#4c4139'
    ctx.font = '600 12.5px Consolas, monospace'
    ctx.fillText(`HEX   ${c.hex.toUpperCase()}`, 444, 276)
    ctx.font = '12px Consolas, monospace'
    ctx.fillStyle = '#62554b'
    ctx.fillText(`RGB   ${rgb.r}, ${rgb.g}, ${rgb.b}`, 444, 302)
    ctx.fillText(`HSL   ${hsl.h}° / ${hsl.s}% / ${hsl.l}%`, 444, 326)
    ctx.fillStyle = '#85776c'
    ctx.font = '11.5px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(`耐光评级  ${c.lightfast} / 100`, 444, 354)
  } else {
    // 版式四：现代东方留白明信片（3x 超清高对比锐利排版）
    ctx.fillStyle = '#faf7f1'
    ctx.fillRect(0, 0, w, h)

    ctx.fillStyle = c.hex
    ctx.fillRect(0, 0, w, 240)

    ctx.fillStyle = tintLight
    ctx.fillRect(0, 240, w, 5)

    ctx.fillStyle = onColorInk
    ctx.font = '15px "Songti SC", "SimSun", serif'
    const mLines = wrapChineseText(ctx, `“${text}”`, w - 68)
    mLines.slice(0, 2).forEach((line, i) => {
      ctx.fillText(line, 34, 214 - (Math.min(mLines.length, 2) - 1 - i) * 24)
    })

    ctx.fillStyle = '#241c17'
    ctx.font = '700 40px "Songti SC", "SimSun", serif'
    ctx.fillText(c.name, 34, 304)

    ctx.fillStyle = '#5c5047'
    ctx.font = pinyinFont
    ctx.fillText(`${c.pinyin}  ·  ${c.dynasty}  ·  ${c.source}`, 36, 334)

    ctx.fillStyle = '#3b312a'
    ctx.font = '600 13.5px Consolas, monospace'
    ctx.textAlign = 'right'
    ctx.fillText(c.hex.toUpperCase(), w - 34, 294)
    ctx.font = '12.5px Consolas, monospace'
    ctx.fillStyle = '#554940'
    ctx.fillText(`RGB (${rgb.r}, ${rgb.g}, ${rgb.b})`, w - 34, 319)
    ctx.fillText(`HSL (${hsl.h}°, ${hsl.s}%, ${hsl.l}%)`, w - 34, 344)
    ctx.textAlign = 'left'

    ctx.fillStyle = '#9c4b41'
    ctx.fillRect(34, 358, 34, 3.5)
    ctx.fillStyle = '#6c5f55'
    ctx.font = '600 11px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText('HUIJING · CHINESE TRADITIONAL COLOR CARD', 78, 364)
  }
}

function downloadCardPng() {
  const canvas = cardCanvasRef.value
  if (!canvas) return
  const c = getColorById(cardColorId.value)
  const link = document.createElement('a')
  link.download = `huijing-${c.id}-${cardStyle.value}-card.png`
  link.href = canvas.toDataURL('image/png')
  link.click()
  store.showToast(`已保存「${c.name}」高清传统色卡图片`)
}

onMounted(() => {
  loadPreset('palace')
  drawColorCard()
})
</script>

<template>
  <div class="page-container">
    <h2 class="section-title">以图寻中国色 · 色彩实验室</h2>
    <p class="section-sub">
      从摄影与古画中提取中国传统色，检验文字阅读清晰度与色觉体验，并定制专属收藏色卡。
    </p>

    <!-- 模块 A：以图寻中国色 -->
    <section class="card lab-section">
      <div class="lab-head">
        <div>
          <h3>一、以图寻中国色</h3>
          <p class="hint">上传风景、汉服或器物照片，或选用示例图，自动提取 5 种主色并匹配最相近的中国传统色。</p>
        </div>
        <div class="preset-bar">
          <button
            v-for="p in presets"
            :key="p.key"
            class="chip"
            :class="{ active: activePreset === p.key }"
            @click="loadPreset(p.key)"
          >
            {{ p.label }}
          </button>
          <button class="btn btn-primary" @click="fileInputRef?.click()">上传本地照片</button>
          <input
            ref="fileInputRef"
            type="file"
            accept="image/*"
            style="display: none"
            @change="onFileSelected"
          />
        </div>
      </div>

      <div class="extract-grid">
        <div class="canvas-col">
          <div
            class="canvas-box"
            :class="{ 'is-dragover': isDragOver, 'is-loading': loadingImage }"
            @dragover.prevent="isDragOver = true"
            @dragleave="isDragOver = false"
            @drop.prevent="onCanvasDrop"
          >
            <div class="canvas-stage">
              <canvas
                ref="extractCanvasRef"
                class="extract-canvas"
                title="点击画面任意位置即可吸取传统色"
                @click="onCanvasPickPixel"
              ></canvas>
              <span
                v-if="pickedSample"
                class="pick-pin"
                :style="{
                  left: `${pickedSample.xPct}%`,
                  top: `${pickedSample.yPct}%`,
                  background: pickedSample.sourceHex
                }"
              ></span>
            </div>
            <div v-if="isDragOver" class="drop-overlay">松开即可导入图片提取中国色</div>
          </div>

          <div class="canvas-tip">
            <span v-if="!pickedSample">提示：支持直接拖入图片到画框，或点击画面任意像素点取色。</span>
            <div v-else class="picked-bar">
              <span class="picked-info">
                <span class="pick-dot" :style="{ background: pickedSample.sourceHex }"></span>
                <span>→</span>
                <span class="pick-dot" :style="{ background: pickedSample.matched.hex }"></span>
                <strong>{{ pickedSample.matched.name }}</strong>
                <span class="sim-badge">{{ pickedSample.similarity }}%</span>
              </span>
              <span class="row-actions">
                <button class="mini-btn" data-keep-dock @click="store.applyTheme(pickedSample.matched)">试色</button>
                <button class="mini-btn" @click="sendToLabFg(pickedSample.matched)">设前景</button>
                <button class="mini-btn" @click="sendToColorCard(pickedSample.matched)">做色卡</button>
                <button
                  class="mini-btn"
                  :class="{ 'fav-active': store.isFavorite(pickedSample.matched.id) }"
                  @click="store.toggleFavorite(pickedSample.matched.id)"
                >
                  {{ store.isFavorite(pickedSample.matched.id) ? '已藏' : '收藏' }}
                </button>
              </span>
            </div>
          </div>
        </div>

        <div class="extract-results">
          <div class="results-top">
            <strong>原图主色 → 匹配中国传统色</strong>
            <button class="mini-btn" @click="addAllExtractedToFav">一键全部加入色单</button>
          </div>

          <div v-for="(item, idx) in extractedMatches" :key="idx" class="match-row match-row-ext">
            <div class="match-pair">
              <span class="match-dot" :style="{ background: item.sourceHex }" title="原图主色"></span>
              <span class="arrow">→</span>
              <span
                class="match-dot"
                :style="{ background: item.matched.hex }"
                :title="item.matched.name"
              ></span>
              <div class="match-meta-col">
                <div>
                  <strong style="font-family: var(--font-serif)">{{ item.matched.name }}</strong>
                  <span class="sim-badge">匹配 {{ item.similarity }}%</span>
                  <span class="ratio-badge">占比 {{ item.ratio }}%</span>
                </div>
                <div class="hex-compare">
                  {{ item.sourceHex.toUpperCase() }} → {{ item.matched.hex.toUpperCase() }}
                </div>
                <div class="ratio-bar-track" aria-hidden="true">
                  <span
                    class="ratio-bar-fill"
                    :style="{ width: `${Math.max(4, Math.min(100, item.ratio))}%`, background: item.matched.hex }"
                  ></span>
                </div>
              </div>
            </div>
            <div class="row-actions">
              <button class="mini-btn" data-keep-dock @click="store.applyTheme(item.matched)">试色</button>
              <button class="mini-btn" title="设为下方可读性测试文字色" @click="sendToLabFg(item.matched)">前景</button>
              <button class="mini-btn" title="设为下方可读性测试底色" @click="sendToLabBg(item.matched)">底色</button>
              <button class="mini-btn" title="带入下方色卡生成器" @click="sendToColorCard(item.matched)">色卡</button>
              <button
                class="mini-btn"
                :class="{ 'fav-active': store.isFavorite(item.matched.id) }"
                @click="store.toggleFavorite(item.matched.id)"
              >
                {{ store.isFavorite(item.matched.id) ? '已藏' : '收藏' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 模块 B：WCAG 2.1 无障碍可读性 + 色弱模拟 -->
    <div class="two-col">
      <section class="card">
        <h3>二、文字清晰度检验 &amp; 色觉模拟</h3>
        <p class="hint">检验两种传统色搭配文字与底色时的阅读清晰度，并可切换不同色觉视角预览效果。</p>

        <div class="wcag-controls">
          <div class="select-col">
            <label>前景文字色</label>
            <CustomSelect
              v-model="fgId"
              :options="colorSelectOptions"
              aria-label="前景文字色"
              style="width: 100%"
            />
          </div>
          <button
            class="btn btn-outline swap-btn"
            :class="{ spun: swapSpin }"
            @click="swapColors"
            title="对调前景色与背景色"
          >
            <span class="swap-icon">⇄</span>
          </button>
          <div class="select-col">
            <label>背景底色</label>
            <CustomSelect
              v-model="bgId"
              :options="colorSelectOptions"
              aria-label="背景底色"
              style="width: 100%"
            />
          </div>
        </div>

        <div class="vision-tabs">
          <button
            v-for="v in visionModes"
            :key="v.key"
            class="chip"
            :class="{ active: visionMode === v.key }"
            @click="visionMode = v.key"
          >
            {{ v.label }}
          </button>
        </div>

        <div
          class="wcag-preview"
          :style="{
            background: bgColor.hex,
            color: fgColor.hex,
            filter: visionMode === 'none' ? 'none' : `url(#${visionMode})`
          }"
        >
          <div class="preview-title">{{ fgColor.name }} × {{ bgColor.name }} · 东方可读性实测</div>
          <p class="preview-body">
            “{{ fgColor.poem }}”——常规正文阅读测试，检验前景色「{{ fgColor.name }}」在「{{
              bgColor.name
            }}」底色上的清晰程度与舒适度。
          </p>
        </div>

        <div class="wcag-score-box">
          <div class="score-line">
            <span>
              对比度比值：<strong>{{ ratio.toFixed(2) }} : 1</strong>
            </span>
            <span class="wcag-badge" :class="wcagResult.tone">
              {{ wcagResult.level }} · {{ wcagResult.label }}
            </span>
          </div>
          <div class="custom-progress-track" role="progressbar" :aria-valuenow="Math.min(12, ratio)" aria-valuemin="0" aria-valuemax="12">
            <div
              class="custom-progress-fill"
              :class="wcagResult.tone"
              :style="{ width: `${Math.min(100, (ratio / 12) * 100)}%` }"
            ></div>
          </div>
          <p class="hint" style="margin: 6px 0 0">{{ wcagResult.desc }}</p>

          <div v-if="recommendedFgColors.length" class="wcag-suggest-row">
            <span class="suggest-label">一键替换可读文字色：</span>
            <button
              v-for="item in recommendedFgColors"
              :key="item.color.id"
              type="button"
              class="mini-btn suggest-chip"
              @click="fgId = item.color.id"
            >
              <span class="suggest-dot" :style="{ background: item.color.hex }"></span>
              <span>{{ item.color.name }} ({{ item.r.toFixed(1) }}:1)</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 模块 C：中国传统色卡定制 -->
      <section class="card">
        <h3>三、中国传统色卡定制</h3>
        <p class="hint">自选传统色、版式与题字诗句，生成带朱砂印章的收藏级色卡并保存图片。</p>

        <div class="card-gen-controls">
          <CustomSelect
            v-model="cardColorId"
            :options="colorSelectOptions"
            aria-label="选择色卡传统色"
            style="flex: 1"
            @change="onCardColorManualChange"
          />
          <button class="btn btn-primary" @click="downloadCardPng">保存色卡图片</button>
        </div>

        <div class="style-tabs">
          <button
            v-for="st in cardStyles"
            :key="st.key"
            class="chip"
            :class="{ active: cardStyle === st.key }"
            @click="cardStyle = st.key"
          >
            {{ st.label }}
          </button>
        </div>

        <div class="poem-input-row">
          <input
            v-model="cardPoem"
            class="input-field"
            style="flex: 1"
            maxlength="32"
            placeholder="自定义色卡题字或古典诗句..."
            @input="onCardPoemInput"
          />
          <span class="poem-count">{{ cardPoem.length }}/32</span>
          <button
            v-if="cardPoem !== getColorById(cardColorId).poem"
            type="button"
            class="mini-btn"
            @click="resetCardPoem"
          >
            恢复原诗
          </button>
        </div>

        <div class="card-preview-wrap">
          <canvas ref="cardCanvasRef" class="card-preview-canvas"></canvas>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.lab-section {
  margin-bottom: 22px;
}

.match-row-ext {
  flex-wrap: wrap;
  gap: 8px;
}

.match-meta-col {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.ratio-badge {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  margin-left: 5px;
  background: var(--bg-subtle);
  color: var(--ink-secondary);
  font-family: Consolas, monospace;
}

.ratio-bar-track {
  width: 128px;
  height: 4px;
  border-radius: 999px;
  background: rgba(58, 47, 40, 0.12);
  overflow: hidden;
}

.ratio-bar-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  transition: width 0.25s ease;
}

.wcag-suggest-row {
  margin-top: 10px;
  padding-top: 9px;
  border-top: 1px dashed var(--border-soft);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.suggest-label {
  font-size: 11.5px;
  color: var(--ink-secondary);
}

.suggest-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.suggest-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1px solid rgba(58, 47, 40, 0.35);
}

.poem-input-row {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 12px;
}

.poem-count {
  font-family: Consolas, monospace;
  font-size: 11px;
  color: var(--ink-muted);
  white-space: nowrap;
}

.lab-section h3,
.card h3 {
  font-family: var(--font-serif);
  font-size: 19px;
  margin-bottom: 4px;
}

.hint {
  font-size: 12px;
  color: var(--ink-muted);
  margin-bottom: 14px;
}

.lab-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}

.preset-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.extract-grid {
  display: grid;
  grid-template-columns: 1fr 1.05fr;
  gap: 20px;
  align-items: start;
}

.canvas-col {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.canvas-box {
  position: relative;
  background: var(--bg-paper);
  border: 1.5px solid var(--border-ink);
  border-radius: var(--radius);
  overflow: hidden;
  display: grid;
  place-items: center;
  min-height: 280px;
  transition: border-color 0.2s ease, opacity 0.2s ease;
}

.canvas-box.is-dragover {
  border-color: var(--seal-red);
  border-style: dashed;
}

.canvas-box.is-loading {
  opacity: 0.65;
}

.canvas-stage {
  position: relative;
  width: 100%;
}

.extract-canvas {
  width: 100%;
  height: auto;
  display: block;
  cursor: crosshair;
}

.pick-pin {
  position: absolute;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2.5px solid #faf6f0;
  box-shadow: 0 0 0 1.5px #2c231e, 0 2px 8px rgba(0, 0, 0, 0.35);
  transform: translate(-50%, -50%);
  pointer-events: none;
  transition: left 0.14s ease, top 0.14s ease;
}

.drop-overlay {
  position: absolute;
  inset: 0;
  background: rgba(156, 75, 65, 0.85);
  color: #faf6f0;
  display: grid;
  place-items: center;
  font-family: var(--font-serif);
  font-size: 16px;
  letter-spacing: 1px;
  pointer-events: none;
}

.canvas-tip {
  font-size: 12px;
  color: var(--ink-muted);
  min-height: 30px;
  display: flex;
  align-items: center;
}

.picked-bar {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  border-radius: var(--radius);
  background: var(--bg-paper);
  border: 1px solid var(--border-soft);
  color: var(--ink-primary);
}

.picked-info {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-serif);
}

.pick-dot {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  border: 1px solid rgba(58, 47, 40, 0.32);
  display: inline-block;
}

.extract-results {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.results-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  margin-bottom: 2px;
}

.arrow {
  color: var(--ink-muted);
  font-weight: 700;
}

.sim-badge {
  font-size: 11px;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(var(--theme-rgb), 0.12);
  color: var(--theme);
}

.hex-compare {
  font-size: 11px;
  font-family: Consolas, monospace;
  color: var(--ink-muted);
}

.row-actions {
  display: flex;
  gap: 5px;
}

.wcag-controls {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  margin-bottom: 12px;
}

.select-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--ink-secondary);
}

.swap-btn {
  padding: 7px 12px;
}

.swap-icon {
  display: inline-block;
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.swap-btn.spun .swap-icon {
  transform: rotate(180deg);
}

.vision-tabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.wcag-preview {
  padding: 20px;
  border-radius: var(--radius);
  border: 1.5px solid var(--border-ink);
  margin-bottom: 14px;
  transition: all 0.2s ease;
}

.preview-title {
  font-family: var(--font-serif);
  font-size: 20px;
  font-weight: 700;
  margin-bottom: 8px;
}

.preview-body {
  font-size: 14px;
  line-height: 1.7;
}

.wcag-score-box {
  background: var(--bg-paper);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius);
  padding: 12px 14px;
}

.score-line {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
  margin-bottom: 8px;
}

.wcag-badge {
  font-size: 12px;
  font-weight: 600;
  padding: 2px 10px;
  border-radius: 999px;
}

.wcag-badge.excellent {
  background: rgba(61, 142, 107, 0.16);
  color: #225e43;
}

.wcag-badge.good {
  background: rgba(43, 115, 175, 0.16);
  color: #1c507c;
}

.wcag-badge.warn {
  background: rgba(217, 155, 38, 0.2);
  color: #825909;
}

.wcag-badge.fail {
  background: rgba(192, 44, 56, 0.16);
  color: #931f28;
}

.custom-progress-track {
  width: 100%;
  height: 8px;
  border-radius: 999px;
  background: rgba(58, 47, 40, 0.12);
  overflow: hidden;
}

.custom-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--seal-red);
  transition: width 0.28s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.2s ease;
}

.custom-progress-fill.excellent {
  background: #3d8e6b;
}

.custom-progress-fill.good {
  background: #2b73af;
}

.custom-progress-fill.warn {
  background: #d99b26;
}

.custom-progress-fill.fail {
  background: #c02c38;
}

.card-gen-controls {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}

.style-tabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.card-preview-wrap {
  border: none;
  border-radius: 0;
  overflow: hidden;
  background: transparent;
}

.card-preview-canvas {
  width: 100%;
  height: auto;
  display: block;
}

@media (max-width: 900px) {
  .extract-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .wcag-controls {
    flex-direction: column;
    align-items: stretch;
  }
  .swap-btn {
    align-self: center;
  }
}
</style>
