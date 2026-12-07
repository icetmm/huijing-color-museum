<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { getColorById } from '@/data/colors'
import { useThemeStore } from '@/stores/themeStore'

const props = defineProps({
  activeSpotId: {
    type: String,
    default: 'dunhuang'
  }
})

const emit = defineEmits(['select-spot'])

const router = useRouter()
const store = useThemeStore()
const stageRef = ref(null)
const canvasRef = ref(null)
const realmReturnBtnRef = ref(null)
const webglFailed = ref(false)
let lastRealmTriggerEl = null

const camMode = ref('overview') // 'overview' | 'mural' | 'vitrine'

// 悬停与「步入画境」状态
const hoveredArt = ref(null)
const activeRealm = ref(null)
const activeHotspot = ref(null)
const showGuides = ref(true)
const portalFlash = ref(false)
const isExpanded = ref(false)

// 高清实景画境交互状态（1.24 过扫描安全区 + 缓慢 3D 环转缓动，确保全角度无黑边）
const REALM_BASE_SCALE = 1.24
const realmScale = ref(REALM_BASE_SCALE)
const realmPanX = ref(0)
const realmPanY = ref(0)
const realmTiltX = ref(0)
const realmTiltY = ref(0)
const realmDriftPanX = ref(0)
const realmDriftPanY = ref(0)
const realmDriftRotX = ref(0)
const realmDriftRotY = ref(0)
const realmDriftRotZ = ref(0)
const isRealmDragging = ref(false)
let realmDriftClock = 0
let realmDragging = false
let realmLastX = 0
let realmLastY = 0
let stageHovered = false
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false

// 6 大非遗产地实景壁画 + 画中点色锚点
const ARTWORKS = [
  {
    id: 'dunhuang',
    short: '敦煌',
    region: '甘肃 · 敦煌',
    title: '敦煌莫高窟 · 岩彩丝路',
    subtitle: '点击画中发光锚点，溯源莫高窟千年矿石颜料',
    poem: '大漠孤烟直，长河落日圆。',
    imageUrl: './samples/dunhuang.jpg',
    primaryColorId: 'tuhong',
    colorIds: ['tuhong', 'qunqing', 'xionghuang', 'canghuang'],
    hotspots: [
      { id: 'qunqing', x: 76, y: 20, label: '大漠天穹 · 群青', note: '丝路西域青金石研磨，莫高窟盛唐壁画最珍贵的宝石蓝' },
      { id: 'tuhong', x: 64, y: 46, label: '九层楼崖壁 · 陶土红', note: '天然赤铁矿 Fe₂O₃，低饱和度矿石基底历经千年不褪' },
      { id: 'canghuang', x: 24, y: 66, label: '鸣沙山丘 · 苍黄', note: '天然黄土 FeO(OH)，沉静厚重的敦煌大漠砂岩色' },
      { id: 'xionghuang', x: 42, y: 36, label: '落日余晖 · 雄黄', note: '四硫化四砷暖橙矿物，古代用于壁画勾金与落日晕染' }
    ]
  },
  {
    id: 'yunnan',
    short: '滇中',
    region: '云南 · 东川',
    title: '滇中孔雀石 · 千里青绿',
    subtitle: '点击画中发光锚点，溯源青绿山水的天然铜矿脉',
    poem: '江山千里入画屏，石青石绿染烟霞。',
    imageUrl: './samples/landscape.jpg',
    primaryColorId: 'shilv',
    colorIds: ['shilv', 'shiqing', 'tianqing', 'tenghuang'],
    hotspots: [
      { id: 'tianqing', x: 26, y: 26, label: '远空晨雾 · 天青', note: '雨过天青云破处，极淡青灰映照云贵高原晨雾远空' },
      { id: 'shiqing', x: 54, y: 42, label: '重峦叠嶂 · 石青', note: '天然蓝铜矿水飞研磨，勾勒青绿山水主峰骨力' },
      { id: 'shilv', x: 35, y: 66, label: '孔雀翠峰 · 石绿', note: '云南东川天然孔雀石矿脉呈色，成就千里江山翠绿碧波' },
      { id: 'tenghuang', x: 76, y: 30, label: '破晓微光 · 藤黄', note: '海藤树树脂透明植物黄，晕染晨曦暖金云光' }
    ]
  },
  {
    id: 'wanshan',
    short: '万山',
    region: '贵州 · 铜仁',
    title: '万山朱砂 · 千年丹脉',
    subtitle: '点击画中发光锚点，溯源中国丹砂王国的辰砂原晶',
    poem: '丹砂炼就千年色，印泥红透半卷书。',
    imageUrl: './samples/wanshan.jpg',
    primaryColorId: 'zhusha',
    colorIds: ['zhusha', 'yanzhi', 'tuhong', 'songyan'],
    hotspots: [
      { id: 'zhusha', x: 48, y: 46, label: '原生晶簇 · 朱砂', note: '贵州万山天然硫化汞（HgS）晶体，色泽正红炽烈，耐光极佳' },
      { id: 'tuhong', x: 28, y: 62, label: '研钵细粉 · 陶土红', note: '经瓷钵水飞细研分出的沉稳暖红，常用于重彩打底' },
      { id: 'yanzhi', x: 68, y: 52, label: '浮色精漂 · 胭脂', note: '水漂最细腻的上层明红，润泽鲜亮如宫廷印泥' },
      { id: 'songyan', x: 74, y: 28, label: '伴生围岩 · 松烟墨', note: '深灰石英伴生矿岩，衬托出辰砂晶体宝石般的丹红光泽' }
    ]
  },
  {
    id: 'jingdezhen',
    short: '景德镇',
    region: '江西 · 景德镇',
    title: '景德镇汝窑 · 雨过天青',
    subtitle: '点击画中发光锚点，赏析宋瓷窑变天青釉色之美',
    poem: '雨过天青云破处，这般颜色做将来。',
    imageUrl: './samples/jingdezhen.jpg',
    primaryColorId: 'tianqing',
    colorIds: ['tianqing', 'yuebai', 'qingshui', 'chabai'],
    hotspots: [
      { id: 'tianqing', x: 50, y: 42, label: '汝窑器身 · 天青', note: '高岭土配玛瑙末与微量铁釉，1280℃ 还原焰烧出雨过天青' },
      { id: 'yuebai', x: 34, y: 28, label: '釉面高光 · 月白', note: '乳浊釉层在柔光下泛出温润似玉的月白微光' },
      { id: 'qingshui', x: 64, y: 58, label: '积釉深处 · 秘色青', note: '器身弧线积釉处呈现如秋水般幽深的秘色青韵' },
      { id: 'chabai', x: 26, y: 70, label: '素胎衬底 · 茶白', note: '温润素雅的米白底色，尽显宋代极简器物美学' }
    ]
  },
  {
    id: 'huizhou',
    short: '徽州',
    region: '安徽 · 黄山',
    title: '徽州古墨 · 松烟十万杵',
    subtitle: '点击画中发光锚点，体味“落纸如漆”的徽墨五色',
    poem: '轻胶十万杵，松烟入素笺。',
    imageUrl: './samples/huizhou.jpg',
    primaryColorId: 'songyan',
    colorIds: ['songyan', 'wujin', 'xuanqing', 'hupo'],
    hotspots: [
      { id: 'songyan', x: 46, y: 48, label: '徽墨墨锭 · 松烟墨', note: '采黄山古松烧烟，配天然动物胶经十万杵锤炼而成' },
      { id: 'hupo', x: 58, y: 38, label: '墨模描金 · 琥珀', note: '梨木墨模压印纹饰后以真金填绘，庄重典雅' },
      { id: 'wujin', x: 28, y: 62, label: '歙砚墨池 · 乌金', note: '徽州歙砚发墨细腻，浓墨泛出温润乌金光泽' },
      { id: 'xuanqing', x: 74, y: 58, label: '老松枝影 · 玄青', note: '深邃沉静的玄青暗调，呼应“墨分五色”的东方留白' }
    ]
  },
  {
    id: 'suzhou',
    short: '苏州',
    region: '江苏 · 苏州',
    title: '苏州姜思序堂 · 江南画色',
    subtitle: '点击画中发光锚点，溯源姑苏百年国画颜料草木清雅色',
    poem: '沾衣欲湿杏花雨，吹面不寒杨柳风。',
    imageUrl: './samples/jiangnan.jpg',
    primaryColorId: 'piaobi',
    colorIds: ['piaobi', 'yuebai', 'haitang', 'dailan'],
    hotspots: [
      { id: 'yuebai', x: 30, y: 34, label: '粉墙留白 · 月白', note: '极淡蓝靛微染素绢，如月光与晨雾洒在江南白墙之上' },
      { id: 'dailan', x: 74, y: 32, label: '黛瓦飞檐 · 黛蓝', note: '蓼蓝发酵靛蓝素，沉静含蓄的江南屋瓦剪影' },
      { id: 'haitang', x: 22, y: 58, label: '岸边春桃 · 海棠红', note: '苏木明矾媒染，明媚而不艳俗的江南春花之色' },
      { id: 'piaobi', x: 52, y: 74, label: '运河碧波 · 缥碧', note: '轻靛与栀子黄套染，水皆缥碧、清透如玉' }
    ]
  }
]

const activeIndex = computed(() => {
  const idx = ARTWORKS.findIndex((a) => a.id === props.activeSpotId)
  return idx >= 0 ? idx : 0
})

const activeArt = computed(() => ARTWORKS[activeIndex.value])

const realmColors = computed(() =>
  activeRealm.value ? activeRealm.value.colorIds.map((id) => getColorById(id)) : []
)

const activeHotspotColor = computed(() =>
  activeHotspot.value ? getColorById(activeHotspot.value.id) : null
)

const realmImageStyle = computed(() => {
  const rotX = (realmDriftRotX.value + realmTiltX.value * 0.4).toFixed(3)
  const rotY = (realmDriftRotY.value + realmTiltY.value * 0.4).toFixed(3)
  const rotZ = realmDriftRotZ.value.toFixed(3)
  return {
    transform: `perspective(1400px) translate3d(calc(${realmPanX.value}px + ${realmDriftPanX.value}%), calc(${realmPanY.value}px + ${realmDriftPanY.value}%), 0) scale(${realmScale.value}) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ}deg)`
  }
})

const camPresets = [
  { key: 'overview', label: '展厅全景' },
  { key: 'mural', label: '推进观画' },
  { key: 'vitrine', label: '展柜观器' }
]

const exhibitOptions = [
  { key: 'fan', label: '宋式折扇', url: './models/song_folding_fan.glb' },
  { key: 'bowl', label: '葵口茶盏', url: './models/lotus_tea_bowl.glb' },
  { key: 'jade', label: '汉代玉璧', url: './models/han_jade_bi.glb' },
  { key: 'crystal', label: '矿物晶簇', url: './models/mineral_crystal.glb' }
]

function selectArtByIndex(idx) {
  const wrapped = ((idx % ARTWORKS.length) + ARTWORKS.length) % ARTWORKS.length
  const target = ARTWORKS[wrapped]
  emit('select-spot', target.id)
  store.applyTheme(target.primaryColorId, false, false)
}

function slidePrev() {
  selectArtByIndex(activeIndex.value - 1)
}

function slideNext() {
  selectArtByIndex(activeIndex.value + 1)
}

function openCurrentRealm() {
  const el = stageRef.value
  if (el) {
    const rect = el.getBoundingClientRect()
    if (rect.top < 60 || rect.bottom > window.innerHeight) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }
  enterPaintingRealm(activeArt.value)
}

defineExpose({
  openCurrentRealm,
  setCamMode,
  slidePrev,
  slideNext
})

function onRealmPointerDown(e) {
  realmDragging = true
  isRealmDragging.value = true
  realmLastX = e.clientX
  realmLastY = e.clientY
}

function onRealmPointerMove(e) {
  const wrap = stageRef.value
  if (!wrap) return
  const rect = wrap.getBoundingClientRect()
  const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2
  const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2
  realmTiltY.value = Number((nx * 2.2).toFixed(2))
  realmTiltX.value = Number((-ny * 1.6).toFixed(2))

  if (realmDragging) {
    const dx = e.clientX - realmLastX
    const dy = e.clientY - realmLastY
    const maxPanX = Math.max(0, ((realmScale.value - REALM_BASE_SCALE) * rect.width) / 2)
    const maxPanY = Math.max(0, ((realmScale.value - REALM_BASE_SCALE) * rect.height) / 2)
    realmPanX.value = Math.max(-maxPanX, Math.min(maxPanX, realmPanX.value + dx))
    realmPanY.value = Math.max(-maxPanY, Math.min(maxPanY, realmPanY.value + dy))
    realmLastX = e.clientX
    realmLastY = e.clientY
  }
}

function onRealmPointerUp() {
  realmDragging = false
  isRealmDragging.value = false
}

function onRealmPointerLeave() {
  realmDragging = false
  isRealmDragging.value = false
  realmTiltX.value = 0
  realmTiltY.value = 0
}

function onRealmWheel(e) {
  e.preventDefault()
  const next = Math.max(REALM_BASE_SCALE, Math.min(2.6, realmScale.value - e.deltaY * 0.0012))
  realmScale.value = Number(next.toFixed(3))
  const wrap = stageRef.value
  if (wrap) {
    const rect = wrap.getBoundingClientRect()
    const maxPanX = Math.max(0, ((realmScale.value - REALM_BASE_SCALE) * rect.width) / 2)
    const maxPanY = Math.max(0, ((realmScale.value - REALM_BASE_SCALE) * rect.height) / 2)
    realmPanX.value = Math.max(-maxPanX, Math.min(maxPanX, realmPanX.value))
    realmPanY.value = Math.max(-maxPanY, Math.min(maxPanY, realmPanY.value))
  }
}

function selectHotspot(hs) {
  activeHotspot.value = activeHotspot.value?.id === hs.id ? null : hs
  store.applyTheme(hs.id, false, false)
}

// ==================== Three.js 场景变量 ====================
let scene = null
let camera = null
let renderer = null
let pmremGen = null
let envRT = null
let galleryGroup = null
let exhibitAnchor = null
let exhibitMat = null
let exhibitWoodMat = null
let exhibitGoldMat = null
let rockMat = null
let dustPoints = null
let mainSpotLight = null

let muralItems = []
let clickablePaintings = []

let raycaster = null
let mouse = null
let loader = null
const modelCache = new Map()
let activeLoadToken = 0
let rafId = 0
let resizeObserver = null
const portalTimers = new Set()

function schedulePortalTimer(fn, ms) {
  const id = setTimeout(() => {
    portalTimers.delete(id)
    fn()
  }, ms)
  portalTimers.add(id)
  return id
}

function clearPortalTimers() {
  portalTimers.forEach((id) => clearTimeout(id))
  portalTimers.clear()
}

const camState = {
  targetPos: new THREE.Vector3(0, 2.55, 7.2),
  targetLook: new THREE.Vector3(0, 2.38, -2.0),
  curLook: new THREE.Vector3(0, 2.38, -2.0),
  yaw: 0,
  pitch: 0,
  zoomOffset: 0,
  targetFov: 48,
  entering: false,
  dragging: false,
  moved: false,
  lastX: 0,
  lastY: 0
}

function setCamMode(mode) {
  camMode.value = mode
  if (camState.entering) {
    clearPortalTimers()
    camState.entering = false
    portalFlash.value = false
    camState.targetFov = 48
  }
  if (activeRealm.value) {
    exitPaintingRealm()
  }
  camState.yaw = 0
  camState.pitch = 0
  camState.zoomOffset = 0
  if (mode === 'overview') {
    camState.targetPos.set(0, 2.55, 7.2)
    camState.targetLook.set(0, 2.38, -2.0)
  } else if (mode === 'mural') {
    camState.targetPos.set(0, 3.05, 0.75)
    camState.targetLook.set(0, 3.05, -4.2)
  } else {
    camState.targetPos.set(1.85, 1.92, 4.15)
    camState.targetLook.set(0, 1.42, 1.9)
  }
}

function createTiledFloorTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#26221f'
  ctx.fillRect(0, 0, 512, 512)

  const step = 64
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const shade = 34 + ((x / step + y / step) % 2) * 6 + Math.floor(Math.random() * 4)
      ctx.fillStyle = `rgb(${shade + 4}, ${shade + 1}, ${shade - 2})`
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4)
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(6, 6)
  return tex
}

// 构造 6 幅可滑动推进的装裱壁画
function createSlidingMural(artSpec, idx) {
  const width = 4.15
  const height = 2.38
  const frameGroup = new THREE.Group()

  const outerMat = new THREE.MeshStandardMaterial({ color: 0x302118, roughness: 0.42, metalness: 0.12 })
  const outer = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, height + 0.4, 0.14), outerMat)
  frameGroup.add(outer)

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd4b274,
    emissive: new THREE.Color(0xcfa55a),
    emissiveIntensity: 0.12,
    roughness: 0.32,
    metalness: 0.65
  })
  const matBoard = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, height + 0.22, 0.155), rimMat)
  frameGroup.add(matBoard)

  const silkBoard = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.16, height + 0.16, 0.162),
    new THREE.MeshStandardMaterial({ color: 0xece3d1, roughness: 0.88 })
  )
  frameGroup.add(silkBoard)

  const artMat = new THREE.MeshStandardMaterial({ color: 0xdfd7c7, roughness: 0.42, metalness: 0.04 })
  const texLoader = new THREE.TextureLoader()
  texLoader.load(artSpec.imageUrl, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    artMat.map = tex
    artMat.color.set(0xffffff)
    artMat.needsUpdate = true
  })

  const painting = new THREE.Mesh(new THREE.PlaneGeometry(width, height), artMat)
  painting.position.z = 0.088
  painting.userData = { art: artSpec, index: idx }
  clickablePaintings.push(painting)
  frameGroup.add(painting)

  const labelCanvas = document.createElement('canvas')
  labelCanvas.width = 420
  labelCanvas.height = 70
  const lctx = labelCanvas.getContext('2d')
  lctx.fillStyle = '#211b17'
  lctx.fillRect(0, 0, 420, 70)
  lctx.strokeStyle = '#cda969'
  lctx.lineWidth = 3
  lctx.strokeRect(4, 4, 412, 62)
  lctx.fillStyle = '#f5eddd'
  lctx.font = '600 22px "Songti SC", "Microsoft YaHei", serif'
  lctx.textAlign = 'center'
  lctx.textBaseline = 'middle'
  lctx.fillText(artSpec.title, 210, 36)

  const placard = new THREE.Mesh(
    new THREE.PlaneGeometry(1.62, 0.27),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(labelCanvas) })
  )
  placard.position.set(0, -height / 2 - 0.44, 0.08)
  frameGroup.add(placard)

  return {
    art: artSpec,
    index: idx,
    group: frameGroup,
    paintingMesh: painting,
    rimMat,
    targetPos: new THREE.Vector3(),
    targetRotY: 0,
    targetScale: 1
  }
}

// 计算环形滑动推进目标位姿
function updateMuralTargets(immediate = false) {
  const n = muralItems.length
  if (!n) return
  const active = activeIndex.value

  muralItems.forEach((item, idx) => {
    let diff = idx - active
    if (diff > n / 2) diff -= n
    if (diff < -n / 2) diff += n

    if (diff === 0) {
      item.targetPos.set(0, 3.28, -3.75)
      item.targetRotY = 0
      item.targetScale = 1.08
      item.rimMat.emissiveIntensity = 0.42
    } else if (Math.abs(diff) === 1) {
      const sign = Math.sign(diff)
      item.targetPos.set(sign * 4.58, 3.18, -4.85)
      item.targetRotY = -sign * 0.26
      item.targetScale = 0.86
      item.rimMat.emissiveIntensity = 0.08
    } else if (Math.abs(diff) === 2) {
      const sign = Math.sign(diff)
      item.targetPos.set(sign * 7.85, 3.08, -5.58)
      item.targetRotY = -sign * 0.48
      item.targetScale = 0.68
      item.rimMat.emissiveIntensity = 0.04
    } else {
      item.targetPos.set(0, 3.0, -7.2)
      item.targetRotY = 0
      item.targetScale = 0.52
      item.rimMat.emissiveIntensity = 0.02
    }

    if (immediate) {
      item.group.position.copy(item.targetPos)
      item.group.rotation.y = item.targetRotY
      item.group.scale.setScalar(item.targetScale)
    }
  })

  if (mainSpotLight) {
    const activeColor = getColorById(ARTWORKS[active].primaryColorId).hex
    mainSpotLight.color.set(activeColor).lerp(new THREE.Color(0xfff1d6), 0.72)
  }
}

function buildSongLatticeScreen(sideSign) {
  const screen = new THREE.Group()
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b281e, roughness: 0.6 })
  const w = 1.6
  const h = 4.6
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.08), woodMat)
  topBar.position.y = h / 2
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.08), woodMat)
  botBar.position.y = -h / 2
  screen.add(topBar, botBar)

  for (let i = -3; i <= 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.036, h, 0.05), woodMat)
    slat.position.x = (i / 3) * (w / 2 - 0.06)
    screen.add(slat)
  }
  ;[-1.2, 0, 1.2].forEach((y) => {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.05), woodMat)
    cross.position.y = y
    screen.add(cross)
  })
  // 贴合左右侧墙摆放，完全不遮挡主展墙的六幅滑动推进壁画
  screen.position.set(sideSign * 9.08, 2.75, -1.6)
  screen.rotation.y = -sideSign * (Math.PI / 2)
  return screen
}

function enterPaintingRealm(artSpec) {
  if (camState.entering || activeRealm.value) return
  lastRealmTriggerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null
  clearPortalTimers()
  camState.entering = true
  hoveredArt.value = null
  camState.yaw = 0
  camState.pitch = 0
  camState.zoomOffset = 0
  camState.targetPos.set(0, 3.1, -2.65)
  camState.targetLook.set(0, 3.1, -4.4)
  camState.targetFov = 74

  schedulePortalTimer(() => {
    portalFlash.value = true
  }, 340)

  schedulePortalTimer(() => {
    activeRealm.value = artSpec
    activeHotspot.value = artSpec.hotspots?.[0] || null
    showGuides.value = true
    realmScale.value = REALM_BASE_SCALE
    realmPanX.value = 0
    realmPanY.value = 0
    realmTiltX.value = 0
    realmTiltY.value = 0
    realmDriftClock = 0
    realmDriftPanX.value = 0
    realmDriftPanY.value = 0
    realmDriftRotX.value = 0
    realmDriftRotY.value = 0
    realmDriftRotZ.value = 0
    camState.entering = false
    camState.targetFov = 48
    nextTick(() => {
      realmReturnBtnRef.value?.focus({ preventScroll: true })
    })

    schedulePortalTimer(() => {
      portalFlash.value = false
    }, 180)
  }, 580)
}

function exitPaintingRealm() {
  if (!activeRealm.value) return
  clearPortalTimers()
  portalFlash.value = true
  schedulePortalTimer(() => {
    activeRealm.value = null
    activeHotspot.value = null
    camState.targetFov = 48
    setCamMode(camMode.value)
    camera?.position.copy(camState.targetPos)
    nextTick(() => {
      if (lastRealmTriggerEl && lastRealmTriggerEl.isConnected) {
        lastRealmTriggerEl.focus({ preventScroll: true })
      }
      lastRealmTriggerEl = null
    })
    schedulePortalTimer(() => {
      portalFlash.value = false
    }, 180)
  }, 200)
}

async function toggleExpandStage() {
  const el = stageRef.value
  if (!el) return
  try {
    if (!document.fullscreenElement && !isExpanded.value) {
      if (el.requestFullscreen) {
        await el.requestFullscreen()
      }
      isExpanded.value = true
    } else if (document.fullscreenElement) {
      await document.exitFullscreen()
      isExpanded.value = false
    } else {
      isExpanded.value = !isExpanded.value
    }
  } catch {
    isExpanded.value = !isExpanded.value
  }
  setTimeout(resizeRenderer, 60)
}

function onFullscreenChange() {
  if (!document.fullscreenElement) {
    isExpanded.value = false
  }
  setTimeout(resizeRenderer, 60)
}

function onKeyDown(e) {
  const tag = e.target?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return
  if (e.key === 'Escape') {
    if (isExpanded.value && !document.fullscreenElement) {
      isExpanded.value = false
      setTimeout(resizeRenderer, 60)
    } else if (activeRealm.value) {
      exitPaintingRealm()
    }
  } else if (
    !activeRealm.value &&
    (isExpanded.value || stageHovered || stageRef.value?.contains(document.activeElement))
  ) {
    if (e.key === 'ArrowLeft') slidePrev()
    else if (e.key === 'ArrowRight') slideNext()
  }
}

function attachExhibitModel(key, rawScene) {
  if (!exhibitAnchor || !exhibitMat) return
  while (exhibitAnchor.children.length) {
    exhibitAnchor.remove(exhibitAnchor.children[0])
  }

  const clone = rawScene.clone(true)
  clone.traverse((obj) => {
    if (obj.isMesh) {
      const mName = obj.material?.name || ''
      const meshName = obj.name || ''
      if (mName.includes('RockMatrix') || meshName.includes('HostRock')) {
        obj.material = rockMat
      } else if (mName.includes('WoodRib') || meshName.includes('WoodRib')) {
        obj.material = exhibitWoodMat
      } else if (mName.includes('GoldAccent') || meshName.includes('GoldAccent')) {
        obj.material = exhibitGoldMat
      } else {
        obj.material = exhibitMat
      }
    }
  })

  const box = new THREE.Box3().setFromObject(clone)
  const size = new THREE.Vector3()
  box.getSize(size)
  const maxDim = Math.max(size.x, size.y, size.z) || 1
  const scale = (key === 'bowl' ? 1.08 : 1.18) / maxDim
  clone.scale.setScalar(scale)

  const scaledBox = new THREE.Box3().setFromObject(clone)
  const center = new THREE.Vector3()
  scaledBox.getCenter(center)
  clone.position.x -= center.x
  clone.position.z -= center.z
  clone.position.y += -scaledBox.min.y + (key === 'fan' ? 0.04 : 0)

  exhibitAnchor.add(clone)
}

function loadExhibit(key) {
  if (!exhibitAnchor || !exhibitMat) return
  const spec = exhibitOptions.find((x) => x.key === key) || exhibitOptions[0]
  const token = ++activeLoadToken

  if (!loader || !spec.url) return

  if (modelCache.has(key)) {
    attachExhibitModel(key, modelCache.get(key))
    return
  }

  loader.load(spec.url, (gltf) => {
    modelCache.set(key, gltf.scene)
    if (token === activeLoadToken) {
      attachExhibitModel(key, gltf.scene)
    }
  })
}

function resizeRenderer() {
  if (!renderer || !camera || !stageRef.value) return
  const w = stageRef.value.clientWidth
  const h = stageRef.value.clientHeight
  if (w > 0 && h > 0) {
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    if (scene) renderer.render(scene, camera)
  }
}

function onPointerDown(e) {
  camState.dragging = true
  camState.moved = false
  camState.lastX = e.clientX
  camState.lastY = e.clientY
  canvasRef.value?.setPointerCapture?.(e.pointerId)
}

function onPointerMove(e) {
  if (!canvasRef.value) return
  const rect = canvasRef.value.getBoundingClientRect()

  if (camState.dragging) {
    const dx = e.clientX - camState.lastX
    const dy = e.clientY - camState.lastY
    if (Math.abs(dx) + Math.abs(dy) > 3) camState.moved = true

    if (!activeRealm.value) {
      camState.yaw += dx * 0.0052
      camState.yaw = Math.max(-1.05, Math.min(1.05, camState.yaw))
      camState.pitch += dy * 0.0046
      camState.pitch = Math.max(-0.5, Math.min(0.5, camState.pitch))
    }
    camState.lastX = e.clientX
    camState.lastY = e.clientY
  }

  if (!activeRealm.value && !camState.entering && raycaster && camera && mouse) {
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(mouse, camera)

    const artHits = raycaster.intersectObjects(clickablePaintings)
    if (artHits.length) {
      hoveredArt.value = artHits[0].object.userData
      canvasRef.value.style.cursor = 'pointer'
      return
    }

    hoveredArt.value = null
    canvasRef.value.style.cursor = camState.dragging ? 'grabbing' : 'grab'
  }
}

function onPointerUp() {
  if (!camState.moved && !activeRealm.value && hoveredArt.value) {
    if (hoveredArt.value.index === activeIndex.value) {
      enterPaintingRealm(hoveredArt.value.art)
    } else {
      selectArtByIndex(hoveredArt.value.index)
    }
  }
  camState.dragging = false
}

function onWheel(e) {
  // 非全屏嵌入态仅按住 Ctrl/⌘ 时缩放，避免拦截页面上下滚轮
  if (!isExpanded.value && !e.ctrlKey && !e.metaKey) return
  e.preventDefault()
  if (!activeRealm.value) {
    camState.zoomOffset = Math.max(-2.2, Math.min(2.2, camState.zoomOffset + e.deltaY * 0.0024))
  }
}

watch(
  () => props.activeSpotId,
  () => {
    updateMuralTargets(false)
  }
)

watch(
  () => store.currentColor.hex,
  (hex) => {
    if (exhibitMat) exhibitMat.color.set(hex)
  }
)

onMounted(() => {
  try {
    const canvas = canvasRef.value
    const stage = stageRef.value
    if (!canvas || !stage) return

    scene = new THREE.Scene()
    scene.background = new THREE.Color(0x171411)
    scene.fog = new THREE.Fog(0x171411, 12, 28)

    camera = new THREE.PerspectiveCamera(48, stage.clientWidth / stage.clientHeight, 0.1, 65)
    camera.position.copy(camState.targetPos)

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(stage.clientWidth, stage.clientHeight, false)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.06

    pmremGen = new THREE.PMREMGenerator(renderer)
    const roomEnv = new RoomEnvironment()
    envRT = pmremGen.fromScene(roomEnv, 0.04)
    roomEnv.dispose()
    scene.environment = envRT.texture

    galleryGroup = new THREE.Group()
    scene.add(galleryGroup)

    const glowTex = (() => {
      const c = document.createElement('canvas')
      c.width = 64
      c.height = 64
      const ctx = c.getContext('2d')
      const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32)
      g.addColorStop(0, 'rgba(255,255,255,0.9)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 64, 64)
      return new THREE.CanvasTexture(c)
    })()

    galleryGroup.add(new THREE.AmbientLight(0xf6efe2, 0.48))

    const centerSpot = new THREE.PointLight(0xffe7c2, 3.0, 18)
    centerSpot.position.set(0, 5.4, 2.4)
    galleryGroup.add(centerSpot)

    mainSpotLight = new THREE.PointLight(0xfff1d6, 2.8, 14)
    mainSpotLight.position.set(0, 4.9, -1.8)
    galleryGroup.add(mainSpotLight)

    const leftLight = new THREE.PointLight(0xffe9c7, 1.7, 13)
    leftLight.position.set(-5.2, 4.4, -2.5)
    galleryGroup.add(leftLight)

    const rightLight = new THREE.PointLight(0xffe9c7, 1.7, 13)
    rightLight.position.set(5.2, 4.4, -2.5)
    galleryGroup.add(rightLight)

    // 1. 宋韵宽厅建筑主体
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(19, 17),
      new THREE.MeshStandardMaterial({
        map: createTiledFloorTexture(),
        roughness: 0.52,
        metalness: 0.08
      })
    )
    floor.rotation.x = -Math.PI / 2
    galleryGroup.add(floor)

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe9e0cf, roughness: 0.92 })
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(19, 6.4), wallMat)
    backWall.position.set(0, 3.2, -6.1)
    galleryGroup.add(backWall)

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(17, 6.4), wallMat)
    leftWall.position.set(-9.2, 3.2, 2.4)
    leftWall.rotation.y = Math.PI / 2
    galleryGroup.add(leftWall)

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(17, 6.4), wallMat)
    rightWall.position.set(9.2, 3.2, 2.4)
    rightWall.rotation.y = -Math.PI / 2
    galleryGroup.add(rightWall)

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(19, 17),
      new THREE.MeshStandardMaterial({ color: 0x221b16, roughness: 0.85 })
    )
    ceiling.rotation.x = Math.PI / 2
    ceiling.position.y = 6.2
    galleryGroup.add(ceiling)

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x35241b, roughness: 0.65 })
    ;[-5.0, -2.0, 1.0, 4.0].forEach((z) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.24, 0.26), woodMat)
      beam.position.set(0, 6.08, z)
      galleryGroup.add(beam)
    })

    galleryGroup.add(buildSongLatticeScreen(-1))
    galleryGroup.add(buildSongLatticeScreen(1))

    // 2. 六幅滑动推进壁画阵列
    clickablePaintings = []
    muralItems = ARTWORKS.map((art, idx) => {
      const item = createSlidingMural(art, idx)
      galleryGroup.add(item.group)
      return item
    })
    updateMuralTargets(true)

    // 3. 中央紫檀玻璃文物展柜（低姿对称托起上方壁画与铭牌，互不遮挡）
    const vx = 0
    const vz = 2.05
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.66, 1.22),
      new THREE.MeshStandardMaterial({ color: 0x291d17, roughness: 0.45, metalness: 0.1 })
    )
    plinth.position.set(vx, 0.33, vz)
    galleryGroup.add(plinth)

    const brassTrim = new THREE.Mesh(
      new THREE.BoxGeometry(1.26, 0.036, 1.26),
      new THREE.MeshStandardMaterial({ color: 0xcfa954, roughness: 0.28, metalness: 0.85 })
    )
    brassTrim.position.set(vx, 0.66, vz)
    galleryGroup.add(brassTrim)

    const vitrineGlass = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 1.32, 1.16),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.05,
        metalness: 0.05,
        transmission: 0.88,
        transparent: true,
        opacity: 0.2,
        depthWrite: false
      })
    )
    vitrineGlass.position.set(vx, 1.34, vz)
    galleryGroup.add(vitrineGlass)

    exhibitMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(store.currentColor.hex),
      roughness: 0.12,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.35,
      side: THREE.DoubleSide
    })
    exhibitWoodMat = new THREE.MeshStandardMaterial({ color: 0x322118, roughness: 0.44, metalness: 0.08 })
    exhibitGoldMat = new THREE.MeshStandardMaterial({ color: 0xd9b34d, roughness: 0.24, metalness: 0.88 })
    rockMat = new THREE.MeshStandardMaterial({ color: 0x2d2723, roughness: 0.9, flatShading: true })

    exhibitAnchor = new THREE.Group()
    exhibitAnchor.position.set(vx, 0.69, vz)
    galleryGroup.add(exhibitAnchor)

    loader = new GLTFLoader()
    loadExhibit('fan')

    // 4. 展厅光束微尘粒子
    const dCount = 100
    const dPos = new Float32Array(dCount * 3)
    for (let i = 0; i < dCount; i++) {
      dPos[i * 3] = (Math.random() - 0.5) * 14
      dPos[i * 3 + 1] = 0.6 + Math.random() * 4.6
      dPos[i * 3 + 2] = -4.6 + Math.random() * 10
    }
    const dGeo = new THREE.BufferGeometry()
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3))
    dustPoints = new THREE.Points(
      dGeo,
      new THREE.PointsMaterial({
        map: glowTex,
        color: 0xf6e6c4,
        size: 0.13,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    )
    galleryGroup.add(dustPoints)

    raycaster = new THREE.Raycaster()
    mouse = new THREE.Vector2()

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerUp)
    canvas.addEventListener('pointerleave', onPointerUp)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('fullscreenchange', onFullscreenChange)

    resizeObserver = new ResizeObserver(resizeRenderer)
    resizeObserver.observe(stage)

    const dirVec = new THREE.Vector3()
    const desiredPos = new THREE.Vector3()
    const desiredLook = new THREE.Vector3()

    const animate = () => {
      rafId = requestAnimationFrame(animate)

      if (Math.abs(camera.fov - camState.targetFov) > 0.05) {
        camera.fov += (camState.targetFov - camera.fov) * 0.1
        camera.updateProjectionMatrix()
      }

      if (!activeRealm.value) {
        for (let i = 0; i < muralItems.length; i++) {
          const m = muralItems[i]
          m.group.position.lerp(m.targetPos, 0.085)
          m.group.rotation.y += (m.targetRotY - m.group.rotation.y) * 0.085
          const nextS = m.group.scale.x + (m.targetScale - m.group.scale.x) * 0.085
          m.group.scale.setScalar(nextS)

          // 悬停画作时，画框金边轻柔提亮（取代冗余顶部弹框）
          const isHovered = hoveredArt.value?.index === m.index
          const baseGlow = m.index === activeIndex.value ? 0.42 : 0.08
          const targetGlow = isHovered ? 0.78 : baseGlow
          m.rimMat.emissiveIntensity += (targetGlow - m.rimMat.emissiveIntensity) * 0.14
        }

        const lerpSpeed = camState.entering ? 0.12 : 0.075
        dirVec.subVectors(camState.targetPos, camState.targetLook).normalize()
        desiredPos.copy(camState.targetPos).addScaledVector(dirVec, camState.zoomOffset)

        if (!camState.entering) {
          desiredPos.x += Math.sin(camState.yaw) * 1.6
          desiredPos.y = Math.max(0.95, Math.min(5.0, desiredPos.y - camState.pitch * 1.15))
        }

        desiredLook.copy(camState.targetLook)
        if (!camState.entering) {
          desiredLook.y = Math.max(0.4, Math.min(5.2, desiredLook.y + camState.pitch * 2.2))
        }

        camera.position.lerp(desiredPos, lerpSpeed)
        camState.curLook.lerp(desiredLook, 0.1)
        camera.lookAt(camState.curLook)

        if (exhibitAnchor && !reducedMotion) exhibitAnchor.rotation.y += 0.006
        if (dustPoints && !reducedMotion) dustPoints.rotation.y += 0.0005
        renderer.render(scene, camera)
      } else if (!realmDragging && !reducedMotion) {
        // 高清画境缓慢转动与环视漂移（严格位于 1.24 过扫描安全区内，永不露黑边）
        realmDriftClock += 0.009
        const t = realmDriftClock
        realmDriftRotY.value = Number((Math.sin(t * 0.45) * 2.15).toFixed(3))
        realmDriftRotX.value = Number((Math.cos(t * 0.34) * 1.1).toFixed(3))
        realmDriftRotZ.value = Number((Math.sin(t * 0.26) * 0.6).toFixed(3))
        realmDriftPanX.value = Number((Math.sin(t * 0.38) * 2.2).toFixed(3))
        realmDriftPanY.value = Number((Math.cos(t * 0.29) * 1.3).toFixed(3))
      }
    }
    animate()
  } catch {
    webglFailed.value = true
  }
})

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId)
  clearPortalTimers()
  window.removeEventListener('keydown', onKeyDown)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  resizeObserver?.disconnect()
  const canvas = canvasRef.value
  if (canvas) {
    canvas.removeEventListener('pointerdown', onPointerDown)
    canvas.removeEventListener('pointermove', onPointerMove)
    canvas.removeEventListener('pointerup', onPointerUp)
    canvas.removeEventListener('pointercancel', onPointerUp)
    canvas.removeEventListener('pointerleave', onPointerUp)
    canvas.removeEventListener('wheel', onWheel)
  }
  modelCache.forEach((cached) => {
    cached.traverse((obj) => {
      if (obj.isMesh) obj.geometry?.dispose()
    })
  })
  modelCache.clear()
  if (scene) {
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose()
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose())
        else {
          obj.material.map?.dispose()
          obj.material.dispose()
        }
      }
    })
  }
  exhibitMat?.dispose()
  exhibitWoodMat?.dispose()
  exhibitGoldMat?.dispose()
  rockMat?.dispose()
  envRT?.dispose()
  pmremGen?.dispose()
  renderer?.dispose()
})
</script>

<template>
  <section class="card gallery-section">
    <!-- 观展机位极简控制栏 -->
    <div class="gallery-toolbar">
      <div class="tool-group">
        <span class="tool-label">观展机位：</span>
        <button
          v-for="p in camPresets"
          :key="p.key"
          type="button"
          class="chip"
          :class="{ active: camMode === p.key }"
          @click="setCamMode(p.key)"
        >
          {{ p.label }}
        </button>
      </div>
      <span class="gallery-hint">拖拽环视展厅 · 轻点壁画步入高清画境</span>
    </div>

    <div
      ref="stageRef"
      class="gallery-stage"
      :class="{ 'is-expanded': isExpanded }"
      @mouseenter="stageHovered = true"
      @mouseleave="stageHovered = false"
    >
      <canvas v-if="!webglFailed" ref="canvasRef" class="gallery-canvas"></canvas>
      <div v-else class="webgl-fallback">
        <strong>数字展厅暂不可用</strong>
        <p style="font-size: 13px; opacity: 0.78">当前浏览器暂不支持立体展厅渲染。</p>
      </div>

      <!-- 右上角放大展示按钮（无原生 title 浮框） -->
      <button
        class="expand-stage-btn"
        aria-label="切换放大展示"
        @click="toggleExpandStage"
      >
        <svg v-if="!isExpanded" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/></svg>
        <svg v-else viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2.5V6H2.5M13.5 6H10V2.5M10 13.5V10h3.5M2.5 10H6v3.5"/></svg>
        <span>{{ isExpanded ? '退出放大' : '放大展示' }}</span>
      </button>

      <!-- 穿越画框宣纸光晕转场遮罩 -->
      <div class="portal-flash" :class="{ active: portalFlash }"></div>

      <!-- 高清实景画境鉴赏台（重构版：轻盈顶栏 + 宣纸色标 + 左下角藏书票式解说卡） -->
      <div
        v-if="activeRealm"
        class="realm-hd-stage"
        @pointerdown="onRealmPointerDown"
        @pointermove="onRealmPointerMove"
        @pointerup="onRealmPointerUp"
        @pointercancel="onRealmPointerUp"
        @pointerleave="onRealmPointerLeave"
        @wheel="onRealmWheel"
      >
        <div
          class="realm-photo-layer"
          :class="{ 'is-dragging': isRealmDragging }"
          :style="realmImageStyle"
        >
          <img :src="activeRealm.imageUrl" :alt="activeRealm.title" class="realm-hd-img" draggable="false" />

          <template v-if="showGuides">
            <button
              v-for="hs in activeRealm.hotspots"
              :key="hs.id"
              class="art-hotspot"
              :class="{ active: activeHotspot?.id === hs.id }"
              :style="{
                left: `${hs.x}%`,
                top: `${hs.y}%`,
                transform: `translate(-50%, -50%) scale(${(1 / realmScale).toFixed(3)})`
              }"
              @pointerdown.stop
              @click.stop="selectHotspot(hs)"
            >
              <span class="hs-pulse" :style="{ background: getColorById(hs.id).hex }"></span>
              <span class="hs-core" :style="{ background: getColorById(hs.id).hex }"></span>
              <span class="hs-label">{{ hs.label }}</span>
            </button>
          </template>
        </div>

        <!-- 顶部轻盈渐隐栏 -->
        <header class="realm-topbar" @pointerdown.stop>
          <div class="realm-top-left">
            <button ref="realmReturnBtnRef" type="button" class="realm-pill-btn" @click="exitPaintingRealm">
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.5L5.5 8 10 12.5"/></svg>
              <span>返回展厅</span>
            </button>
            <button
              class="realm-pill-btn"
              :class="{ 'is-muted': !showGuides }"
              @click="showGuides = !showGuides"
            >
              <span>{{ showGuides ? '隐藏色标' : '显示色标' }}</span>
            </button>
          </div>

          <div class="realm-top-title">
            <span class="rt-region">{{ activeRealm.region }}</span>
            <strong class="rt-name">{{ activeRealm.title }}</strong>
          </div>
          <div class="realm-top-spacer"></div>
        </header>

        <!-- 底部墨色磨砂展签栏（取代笨重白底卡片，轻盈通透不遮挡画境主体） -->
        <div v-if="showGuides" class="realm-bottom-wrap" @pointerdown.stop>
          <div class="realm-strip-bar">
            <div class="realm-pigment-tabs" role="tablist" aria-label="画境传统色标">
              <button
                v-for="hs in activeRealm.hotspots"
                :key="hs.id"
                type="button"
                role="tab"
                :aria-selected="activeHotspot?.id === hs.id"
                class="rp-tab"
                :class="{ active: activeHotspot?.id === hs.id }"
                :style="{ '--rp-hex': getColorById(hs.id).hex }"
                @click="selectHotspot(hs)"
              >
                <span class="rp-dot" :style="{ background: getColorById(hs.id).hex }"></span>
                <span>{{ getColorById(hs.id).name }}</span>
              </button>
            </div>

            <div class="realm-strip-right">
              <span class="realm-strip-poem">“{{ activeRealm.poem }}”</span>
              <button
                v-if="activeHotspot"
                type="button"
                class="rp-toggle-btn"
                @click="activeHotspot = null"
              >
                收起解说
              </button>
              <button
                v-else-if="activeRealm.hotspots?.length"
                type="button"
                class="rp-toggle-btn"
                @click="selectHotspot(activeRealm.hotspots[0])"
              >
                展开解说
              </button>
            </div>
          </div>

          <Transition name="folio-fade">
            <aside
              v-if="activeHotspot && activeHotspotColor"
              class="realm-glass-dock"
            >
              <div class="rgd-left">
                <span class="rgd-swatch" :style="{ background: activeHotspotColor.hex }"></span>
                <div class="rgd-info">
                  <div class="rgd-head-line">
                    <strong class="rgd-name">{{ activeHotspotColor.name }}</strong>
                    <code class="rgd-hex">{{ activeHotspotColor.hex.toUpperCase() }}</code>
                    <span class="rgd-pill">{{ activeHotspotColor.dynasty }}</span>
                    <span class="rgd-spot">{{ activeHotspot.label }}</span>
                  </div>
                  <p class="rgd-note">{{ activeHotspot.note }}</p>
                </div>
              </div>

              <div class="rgd-actions">
                <button
                  type="button"
                  class="rgd-btn"
                  @click="store.applyTheme(activeHotspotColor, false, false)"
                >
                  同步釉色
                </button>
                <button
                  type="button"
                  class="rgd-btn"
                  :class="{ 'is-fav': store.isFavorite(activeHotspotColor.id) }"
                  @click="store.toggleFavorite(activeHotspotColor.id)"
                >
                  {{ store.isFavorite(activeHotspotColor.id) ? '★ 已藏' : '☆ 收藏' }}
                </button>
                <RouterLink :to="`/color/${activeHotspotColor.id}`" class="rgd-btn primary">
                  完整档案 →
                </RouterLink>
              </div>
            </aside>
          </Transition>
        </div>
      </div>

      <!-- 展厅底部：极简单行渐变导览条 -->
      <div v-else class="gallery-dock">
        <div class="dock-nav-group">
          <button class="dock-step-btn" aria-label="上一幅壁画" @click="slidePrev">
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.5L5.5 8 10 12.5"/></svg>
          </button>
          <span class="dock-counter">{{ String(activeIndex + 1).padStart(2, '0') }} / {{ String(ARTWORKS.length).padStart(2, '0') }}</span>
          <button class="dock-step-btn" aria-label="下一幅壁画" @click="slideNext">
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5L10.5 8 6 12.5"/></svg>
          </button>
        </div>

        <nav class="dock-tabs" aria-label="六地非遗壁画切换">
          <button
            v-for="(art, idx) in ARTWORKS"
            :key="art.id"
            class="dock-tab"
            :class="{ active: idx === activeIndex }"
            @click="selectArtByIndex(idx)"
          >
            <span class="dock-dot" :style="{ background: getColorById(art.primaryColorId).hex }"></span>
            <span>{{ art.short }}</span>
          </button>
        </nav>

        <button class="dock-enter-link" @click="openCurrentRealm">
          <span>步入画境</span>
          <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8h9M9 4.5L12.5 8 9 11.5"/></svg>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.gallery-section {
  margin-bottom: 22px;
  padding: 16px;
}

.gallery-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 0 2px 14px;
}

.tool-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.tool-label {
  font-size: 12px;
  color: var(--ink-secondary);
  font-weight: 600;
}

.gallery-hint {
  font-size: 12px;
  color: var(--ink-muted);
}

.gallery-stage {
  position: relative;
  width: 100%;
  height: 580px;
  border-radius: var(--radius);
  overflow: hidden;
  border: 1.5px solid var(--border-ink);
  background: #171411;
}

.gallery-stage.is-expanded {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: 300;
  border-radius: 0;
  border: none;
}

.gallery-stage:fullscreen {
  width: 100vw;
  height: 100vh;
  border-radius: 0;
  border: none;
}

.expand-stage-btn {
  position: absolute;
  top: 14px;
  right: 16px;
  z-index: 14;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 13px;
  border-radius: 999px;
  border: 1px solid rgba(250, 246, 240, 0.28);
  background: rgba(20, 17, 15, 0.42);
  backdrop-filter: blur(10px);
  color: #faf6f0;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.expand-stage-btn:hover {
  background: rgba(20, 17, 15, 0.72);
  border-color: rgba(250, 246, 240, 0.55);
}

.gallery-canvas {
  width: 100%;
  height: 100%;
  display: block;
  cursor: grab;
  touch-action: none;
}

.gallery-canvas:active {
  cursor: grabbing;
}

/* 底部极简单行通透导览条 */
.gallery-dock {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 9;
  padding: 26px 22px 14px;
  background: linear-gradient(to top, rgba(18, 15, 12, 0.84) 0%, rgba(18, 15, 12, 0.44) 58%, transparent 100%);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.dock-nav-group {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: rgba(248, 244, 236, 0.85);
}

.dock-step-btn {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid rgba(248, 244, 236, 0.28);
  background: rgba(248, 244, 236, 0.06);
  color: #faf6f0;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: all 0.2s ease;
}

.dock-step-btn:hover {
  background: rgba(248, 244, 236, 0.2);
  border-color: rgba(248, 244, 236, 0.65);
}

.dock-counter {
  font-family: Consolas, monospace;
  font-size: 11.5px;
  letter-spacing: 0.08em;
  opacity: 0.78;
  min-width: 46px;
  text-align: center;
}

.dock-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.dock-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border: none;
  background: transparent;
  color: rgba(248, 244, 236, 0.66);
  font-family: var(--font-serif);
  font-size: 13px;
  letter-spacing: 0.05em;
  cursor: pointer;
  transition: color 0.2s ease;
}

.dock-tab:hover {
  color: #faf6f0;
}

.dock-tab.active {
  color: #faf6f0;
  font-weight: 600;
}

.dock-tab.active::after {
  content: '';
  position: absolute;
  left: 11px;
  right: 11px;
  bottom: 0;
  height: 1.5px;
  background: #e6c98c;
  border-radius: 1px;
}

.dock-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  opacity: 0.85;
}

.dock-tab.active .dock-dot {
  transform: scale(1.25);
  box-shadow: 0 0 0 2px rgba(250, 246, 240, 0.45);
}

.dock-enter-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border-radius: 6px;
  border: 1px solid rgba(230, 201, 140, 0.55);
  background: rgba(230, 201, 140, 0.14);
  color: #f6ead2;
  font-family: var(--font-serif);
  font-size: 12.5px;
  letter-spacing: 0.06em;
  cursor: pointer;
  transition: all 0.2s ease;
}

.dock-enter-link:hover {
  background: rgba(230, 201, 140, 0.26);
  border-color: #f6ead2;
}

.portal-flash {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle, #faf4e6 0%, #e8dcc4 100%);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.32s ease;
  z-index: 15;
}

.portal-flash.active {
  opacity: 1;
}

/* 高清实景画境鉴赏台（重构版） */
.realm-hd-stage {
  position: absolute;
  inset: 0;
  z-index: 9;
  overflow: hidden;
  background: #141210;
  cursor: grab;
  user-select: none;
  touch-action: none;
}

.realm-hd-stage:active {
  cursor: grabbing;
}

.realm-photo-layer {
  position: relative;
  width: 100%;
  height: 100%;
  transform-origin: center center;
  will-change: transform;
}

.realm-hd-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* 顶部轻盈渐隐栏 */
.realm-topbar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 12;
  padding: 14px 16px 26px;
  background: linear-gradient(to bottom, rgba(16, 13, 11, 0.62) 0%, rgba(16, 13, 11, 0.22) 60%, transparent 100%);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  pointer-events: none;
}

.realm-top-left {
  display: flex;
  align-items: center;
  gap: 8px;
  pointer-events: auto;
}

.realm-top-spacer {
  width: 96px;
  flex-shrink: 0;
}

.realm-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 13px;
  border-radius: 999px;
  border: 1px solid rgba(250, 246, 240, 0.28);
  background: rgba(20, 17, 15, 0.42);
  backdrop-filter: blur(10px);
  color: #faf6f0;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.realm-pill-btn:hover {
  background: rgba(20, 17, 15, 0.72);
  border-color: rgba(250, 246, 240, 0.55);
}

.realm-pill-btn.is-muted {
  background: var(--seal-red);
  border-color: rgba(250, 246, 240, 0.5);
}

.realm-top-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
  color: #faf6f0;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.48);
}

.rt-region {
  font-size: 11.5px;
  color: #e8d5b0;
  letter-spacing: 0.08em;
}

.rt-name {
  font-family: var(--font-serif);
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.08em;
}

/* 画中色标（素雅宣纸微胶囊，融入实景摄影） */
.art-hotspot {
  position: absolute;
  transform: translate(-50%, -50%);
  border: none;
  background: transparent;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 0;
  z-index: 6;
}

.hs-pulse {
  position: absolute;
  left: 0;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  opacity: 0.45;
  animation: hsPulse 2.2s ease-out infinite;
}

@keyframes hsPulse {
  0% {
    transform: scale(0.85);
    opacity: 0.65;
  }
  100% {
    transform: scale(2.15);
    opacity: 0;
  }
}

.hs-core {
  position: relative;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid #faf6f0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
  margin-left: 4px;
  flex-shrink: 0;
}

.hs-label {
  padding: 4px 11px;
  border-radius: 999px;
  background: rgba(248, 244, 236, 0.92);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(58, 47, 40, 0.24);
  color: #2c231e;
  font-family: var(--font-serif);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  box-shadow: 0 4px 14px rgba(18, 14, 11, 0.22);
  transition: all 0.2s ease;
}

.art-hotspot:hover .hs-label {
  background: #faf6f0;
  transform: translateY(-1px);
}

.art-hotspot.active .hs-label {
  background: var(--seal-red);
  color: #faf6f0;
  border-color: rgba(250, 246, 240, 0.65);
}

/* 底部墨色磨砂展签栏 */
.realm-bottom-wrap {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 12;
  padding: 28px 18px 14px;
  background: linear-gradient(
    to top,
    rgba(16, 13, 11, 0.84) 0%,
    rgba(16, 13, 11, 0.45) 58%,
    transparent 100%
  );
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.realm-strip-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.realm-pigment-tabs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.rp-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid rgba(250, 246, 240, 0.24);
  background: rgba(20, 16, 14, 0.56);
  backdrop-filter: blur(10px);
  color: rgba(250, 246, 240, 0.86);
  font-family: var(--font-serif);
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.rp-tab:hover {
  background: rgba(250, 246, 240, 0.16);
  border-color: rgba(250, 246, 240, 0.52);
  color: #ffffff;
}

.rp-tab.active {
  background: rgba(250, 246, 240, 0.94);
  color: #241c17;
  border-color: #faf6f0;
  font-weight: 600;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
}

.rp-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.8);
  flex-shrink: 0;
}

.rp-tab.active .rp-dot {
  border-color: rgba(44, 35, 30, 0.45);
}

.realm-strip-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.realm-strip-poem {
  font-family: var(--font-serif);
  font-size: 13px;
  letter-spacing: 0.06em;
  color: rgba(246, 234, 210, 0.9);
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.65);
}

.rp-toggle-btn {
  padding: 4px 11px;
  border-radius: 999px;
  border: 1px solid rgba(250, 246, 240, 0.28);
  background: rgba(20, 16, 14, 0.5);
  color: rgba(250, 246, 240, 0.86);
  font-size: 11.5px;
  cursor: pointer;
  transition: all 0.18s ease;
}

.rp-toggle-btn:hover {
  background: rgba(250, 246, 240, 0.18);
  border-color: rgba(250, 246, 240, 0.55);
  color: #ffffff;
}

.realm-glass-dock {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  padding: 12px 16px;
  border-radius: 12px;
  background: rgba(22, 18, 15, 0.72);
  backdrop-filter: blur(14px);
  border: 1px solid rgba(250, 246, 240, 0.2);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.32);
  color: #faf6f0;
}

.rgd-left {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 260px;
}

.rgd-swatch {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 2px solid rgba(250, 246, 240, 0.8);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.32);
  flex-shrink: 0;
}

.rgd-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.rgd-head-line {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
}

.rgd-name {
  font-family: var(--font-serif);
  font-size: 19px;
  color: #faf6f0;
  letter-spacing: 1px;
}

.rgd-hex {
  font-family: Consolas, monospace;
  font-size: 11.5px;
  color: rgba(232, 213, 176, 0.88);
}

.rgd-pill {
  font-size: 10.5px;
  padding: 1px 8px;
  border-radius: 999px;
  background: rgba(232, 213, 176, 0.16);
  border: 1px solid rgba(232, 213, 176, 0.34);
  color: #f3e4c4;
}

.rgd-spot {
  font-size: 11.5px;
  color: rgba(250, 246, 240, 0.72);
}

.rgd-note {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: rgba(250, 246, 240, 0.86);
}

.rgd-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.rgd-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px 13px;
  border-radius: 999px;
  border: 1px solid rgba(250, 246, 240, 0.34);
  background: rgba(250, 246, 240, 0.1);
  color: #faf6f0;
  font-size: 12px;
  text-decoration: none;
  cursor: pointer;
  transition: all 0.18s ease;
}

.rgd-btn:hover {
  background: rgba(250, 246, 240, 0.22);
  border-color: rgba(250, 246, 240, 0.65);
}

.rgd-btn.is-fav {
  border-color: #e8d5b0;
  color: #f6e7c8;
  background: rgba(232, 213, 176, 0.18);
}

.rgd-btn.primary {
  background: var(--seal-red);
  border-color: rgba(250, 246, 240, 0.35);
  color: #faf6f0;
}

.rgd-btn.primary:hover {
  background: var(--seal-red-hover);
  border-color: #faf6f0;
}

.folio-fade-enter-active,
.folio-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.folio-fade-enter-from,
.folio-fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

@media (max-width: 720px) {
  .realm-top-title,
  .realm-top-spacer,
  .realm-strip-poem {
    display: none;
  }
}
</style>
