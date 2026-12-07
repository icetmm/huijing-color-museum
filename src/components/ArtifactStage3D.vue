<script>
// 模块级共享 GLB 场景缓存，避免悬浮 3D 窗反复展开/收起时重复请求与解析模型
const sharedModelCache = new Map()
</script>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { useThemeStore } from '@/stores/themeStore'
import { getColorById } from '@/data/colors'
import { getCrackleTextures, getDunhuangGoldTextures } from '@/utils/proceduralArtifacts'
import { mixHex } from '@/utils/carrierVectors'

const props = defineProps({
  compact: { type: Boolean, default: false }
})

const store = useThemeStore()
const stageRef = ref(null)
const canvasRef = ref(null)
const webglFailed = ref(false)
const loadingModel = ref(false)

const shape = ref(store.activeCarrier || 'fan')
const matType = ref('glaze')

const shapes = [
  { key: 'fan', label: '宋式折扇', url: './models/song_folding_fan.glb' },
  { key: 'bowl', label: '葵口茶盏', url: './models/lotus_tea_bowl.glb' },
  { key: 'jade', label: '汉代玉璧', url: './models/han_jade_bi.glb' },
  { key: 'crystal', label: '矿物晶簇', url: './models/mineral_crystal.glb' }
]

const materials = [
  { key: 'glaze', label: '瓷器釉面' },
  { key: 'crackle', label: '冰裂开片釉' },
  { key: 'mineral', label: '天然矿石' },
  { key: 'dunhuang', label: '敦煌泥金岩彩' },
  { key: 'silk', label: '丝绸哑光' }
]

const quickColors = ['tianqing', 'shilv', 'zhusha', 'tenghuang', 'tuhong', 'wujin'].map((id) =>
  getColorById(id)
)

const displayColor = computed(() => store.currentColor)

function previewColor(c) {
  store.applyTheme(c, false, false)
}

function adjustZoom(delta) {
  state.zoom = Math.max(3.2, Math.min(7.2, state.zoom + delta))
}

const statusText = computed(() => {
  const s = shapes.find((x) => x.key === shape.value)?.label || ''
  const m = materials.find((x) => x.key === matType.value)?.label || ''
  return `${s} · ${m} · ${displayColor.value.name}`
})

let scene = null
let camera = null
let renderer = null
let pmremGen = null
let envRT = null
let group = null
let mainMat = null
let woodMat = null
let goldMat = null
let rockMat = null
let pedestalGeo = null
let pedestalMat = null
let goldRingGeo = null
let goldRingMat = null
let cursorLight = null
let currentColor3D = null
let targetColor3D = null
let rafId = 0
let resizeObserver = null
let loader = null
let activeLoadToken = 0
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false

const state = {
  elevation: 0.18, // 相机仰角（弧度），限制在平视略高(0.02)到45°俯视(0.78)，永不钻到底座下方
  rotY: 0.45,
  zoom: props.compact ? 4.9 : 4.8,
  dragging: false,
  lastX: 0,
  lastY: 0
}

function applyMaterialPreset(type) {
  if (!mainMat) return
  mainMat.bumpMap = null
  mainMat.bumpScale = 0
  mainMat.metalnessMap = null
  mainMat.sheen = 0
  mainMat.flatShading = false

  if (type === 'glaze') {
    Object.assign(mainMat, {
      roughness: 0.11,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.95,
      envMapIntensity: 1.35
    })
  } else if (type === 'crackle') {
    const { bumpTex } = getCrackleTextures()
    Object.assign(mainMat, {
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      reflectivity: 0.95,
      envMapIntensity: 1.45,
      bumpMap: bumpTex,
      bumpScale: 0.028
    })
  } else if (type === 'mineral') {
    Object.assign(mainMat, {
      roughness: 0.24,
      metalness: 0.26,
      clearcoat: 0.6,
      clearcoatRoughness: 0.18,
      reflectivity: 0.85,
      envMapIntensity: 1.2,
      flatShading: shape.value === 'crystal'
    })
  } else if (type === 'dunhuang') {
    const { bumpTex, metalTex } = getDunhuangGoldTextures()
    Object.assign(mainMat, {
      roughness: 0.62,
      metalness: 0.38,
      clearcoat: 0.12,
      clearcoatRoughness: 0.45,
      reflectivity: 0.6,
      envMapIntensity: 1.15,
      bumpMap: bumpTex,
      bumpScale: 0.018,
      metalnessMap: metalTex
    })
  } else {
    // silk
    Object.assign(mainMat, {
      roughness: 0.68,
      metalness: 0.02,
      clearcoat: 0.06,
      clearcoatRoughness: 0.55,
      reflectivity: 0.35,
      envMapIntensity: 0.82,
      sheen: 1.0,
      sheenRoughness: 0.36,
      sheenColor: new THREE.Color(mixHex(store.currentColor.hex, '#ffffff', 0.45))
    })
  }
  mainMat.needsUpdate = true
}

function attachModelToStage(key, rawScene) {
  if (!group || !mainMat) return
  const old = group.getObjectByName('mainArtifact')
  if (old) {
    group.remove(old)
  }

  const model = rawScene.clone(true)
  model.name = 'mainArtifact'

  model.traverse((obj) => {
    if (obj.isMesh) {
      const matName = obj.material?.name || ''
      const meshName = obj.name || ''
      if (matName.includes('RockMatrix') || meshName.includes('HostRock')) {
        obj.material = rockMat
      } else if (matName.includes('WoodRib') || meshName.includes('WoodRib')) {
        obj.material = woodMat
      } else if (matName.includes('GoldAccent') || meshName.includes('GoldAccent')) {
        obj.material = goldMat
      } else {
        obj.material = mainMat
      }
      obj.castShadow = true
      obj.receiveShadow = true
    }
  })

  // 居中归一化适配展台紫檀底座（底座顶面在 y = -1.36）
  const box = new THREE.Box3().setFromObject(model)
  const size = new THREE.Vector3()
  const center = new THREE.Vector3()
  box.getSize(size)
  box.getCenter(center)

  const maxDim = Math.max(size.x, size.y, size.z) || 1
  const targetSize = key === 'bowl' ? 2.45 : key === 'fan' ? 2.72 : key === 'jade' ? 2.35 : 2.65
  const scale = targetSize / maxDim
  model.scale.setScalar(scale)

  // 重新计算缩放后包围盒，使底部贴合展台
  const scaledBox = new THREE.Box3().setFromObject(model)
  const scaledCenter = new THREE.Vector3()
  scaledBox.getCenter(scaledCenter)

  model.position.x -= scaledCenter.x
  model.position.z -= scaledCenter.z
  model.position.y +=
    -1.36 - scaledBox.min.y + (key === 'fan' ? 0.14 : key === 'jade' ? 0.12 : 0.02)

  group.add(model)
  applyMaterialPreset(matType.value)
}

function loadArtifactModel(key) {
  if (!group || !mainMat) return
  const spec = shapes.find((s) => s.key === key) || shapes[0]
  const token = ++activeLoadToken

  if (!loader || !spec.url) return

  if (sharedModelCache.has(key)) {
    loadingModel.value = false
    attachModelToStage(key, sharedModelCache.get(key))
    return
  }

  loadingModel.value = true
  loader.load(
    spec.url,
    (gltf) => {
      sharedModelCache.set(key, gltf.scene)
      if (token === activeLoadToken) {
        attachModelToStage(key, gltf.scene)
        loadingModel.value = false
      }
    },
    undefined,
    () => {
      if (token === activeLoadToken) {
        loadingModel.value = false
      }
    }
  )
}

function selectShape(key) {
  shape.value = key
  store.setActiveCarrier(key)
  loadArtifactModel(key)
}

function selectMaterial(key) {
  matType.value = key
  applyMaterialPreset(key)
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
  state.dragging = true
  state.lastX = e.clientX
  state.lastY = e.clientY
  canvasRef.value?.setPointerCapture?.(e.pointerId)
}

function onPointerMove(e) {
  if (!canvasRef.value || !cursorLight) return
  const rect = canvasRef.value.getBoundingClientRect()
  cursorLight.position.x = (((e.clientX - rect.left) / rect.width) * 2 - 1) * 3.8
  cursorLight.position.y = (-((e.clientY - rect.top) / rect.height) * 2 + 1) * 2.6 + 0.5

  if (state.dragging) {
    state.rotY += (e.clientX - state.lastX) * 0.0085
    state.elevation = Math.max(
      0.02,
      Math.min(0.78, state.elevation + (e.clientY - state.lastY) * 0.0055)
    )
    state.lastX = e.clientX
    state.lastY = e.clientY
  }
}

function onPointerUp() {
  state.dragging = false
}

function onWheel(e) {
  // 悬浮窗内直接允许缩放；首页嵌入式展台仅在按住 Ctrl/⌘ 时缩放，避免劫持页面正常滚动
  if (!props.compact && !e.ctrlKey && !e.metaKey) return
  e.preventDefault()
  state.zoom = Math.max(3.2, Math.min(7.2, state.zoom + e.deltaY * 0.003))
}

watch(
  () => store.currentColor.hex,
  (hex) => {
    if (targetColor3D) targetColor3D.set(hex)
    if (mainMat && matType.value === 'silk') {
      mainMat.sheenColor = new THREE.Color(mixHex(hex, '#ffffff', 0.45))
    }
  }
)

watch(
  () => store.activeCarrier,
  (next) => {
    if (next && next !== shape.value) {
      shape.value = next
      loadArtifactModel(next)
    }
  }
)

onMounted(() => {
  try {
    const canvas = canvasRef.value
    const wrap = stageRef.value
    if (!canvas || !wrap) return

    scene = new THREE.Scene()
    camera = new THREE.PerspectiveCamera(40, wrap.clientWidth / wrap.clientHeight, 0.1, 100)
    camera.position.set(0, 0.35, state.zoom)

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(wrap.clientWidth, wrap.clientHeight, false)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08

    // 真实展柜级 IBL 环境反射光照，凸显浮雕、晶棱与釉面高光
    pmremGen = new THREE.PMREMGenerator(renderer)
    const roomEnv = new RoomEnvironment()
    envRT = pmremGen.fromScene(roomEnv, 0.04)
    roomEnv.dispose()
    scene.environment = envRT.texture

    scene.add(new THREE.AmbientLight(0xf6efe2, 0.35))

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.55)
    keyLight.position.set(4.5, 6.5, 5.5)
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(0x9bc4f0, 0.95)
    rimLight.position.set(-5.5, 3.2, -4.5)
    scene.add(rimLight)

    cursorLight = new THREE.PointLight(0xffe7b8, 2.2, 14)
    cursorLight.position.set(2, 1.5, 3.2)
    scene.add(cursorLight)

    currentColor3D = new THREE.Color(store.currentColor.hex)
    targetColor3D = new THREE.Color(store.currentColor.hex)
    mainMat = new THREE.MeshPhysicalMaterial({
      color: currentColor3D,
      roughness: 0.11,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.35,
      side: THREE.DoubleSide
    })
    woodMat = new THREE.MeshStandardMaterial({
      color: 0x322118,
      roughness: 0.44,
      metalness: 0.08
    })
    goldMat = new THREE.MeshStandardMaterial({
      color: 0xd9b34d,
      roughness: 0.24,
      metalness: 0.88
    })
    rockMat = new THREE.MeshStandardMaterial({
      color: 0x2d2723,
      roughness: 0.92,
      metalness: 0.05,
      flatShading: true
    })

    group = new THREE.Group()
    scene.add(group)

    // 紫檀描金圆形展座
    pedestalGeo = new THREE.CylinderGeometry(1.14, 1.28, 0.24, 64)
    pedestalMat = new THREE.MeshStandardMaterial({ color: 0x271c17, roughness: 0.42, metalness: 0.12 })
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat)
    pedestal.position.y = -1.48
    group.add(pedestal)

    goldRingGeo = new THREE.TorusGeometry(1.15, 0.018, 16, 72)
    goldRingMat = new THREE.MeshStandardMaterial({ color: 0xd9b34d, roughness: 0.24, metalness: 0.88 })
    const goldRing = new THREE.Mesh(goldRingGeo, goldRingMat)
    goldRing.rotation.x = Math.PI / 2
    goldRing.position.y = -1.36
    group.add(goldRing)

    loader = new GLTFLoader()
    loadArtifactModel(shape.value)

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerUp)
    canvas.addEventListener('pointerleave', onPointerUp)
    canvas.addEventListener('wheel', onWheel, { passive: false })

    resizeObserver = new ResizeObserver(resizeRenderer)
    resizeObserver.observe(wrap)

    let curElevation = state.elevation
    let curZoom = state.zoom
    const lookTarget = new THREE.Vector3(0, -0.1, 0)

    const animate = () => {
      rafId = requestAnimationFrame(animate)
      if (!state.dragging && !reducedMotion) state.rotY += 0.0045
      group.rotation.y += (state.rotY - group.rotation.y) * 0.12

      curElevation += (state.elevation - curElevation) * 0.12
      curZoom += (state.zoom - curZoom) * 0.1
      camera.position.set(
        0,
        lookTarget.y + Math.sin(curElevation) * curZoom,
        Math.cos(curElevation) * curZoom
      )
      camera.lookAt(lookTarget)

      currentColor3D.lerp(targetColor3D, 0.08)
      mainMat.color.copy(currentColor3D)
      renderer.render(scene, camera)
    }
    animate()
  } catch {
    webglFailed.value = true
  }
})

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId)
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
  pedestalGeo?.dispose()
  pedestalMat?.dispose()
  goldRingGeo?.dispose()
  goldRingMat?.dispose()
  mainMat?.dispose()
  woodMat?.dispose()
  goldMat?.dispose()
  rockMat?.dispose()
  envRT?.dispose()
  pmremGen?.dispose()
  renderer?.dispose()
})
</script>

<template>
  <aside ref="stageRef" class="stage-3d-card" :class="{ compact }">
    <canvas v-if="!webglFailed" ref="canvasRef" class="stage-canvas"></canvas>

    <div v-else class="webgl-fallback">
      <div class="fallback-orb" :style="{ background: displayColor.hex }"></div>
      <strong>{{ displayColor.name }} · {{ displayColor.hex.toUpperCase() }}</strong>
      <p style="font-size: 12px; opacity: 0.78">当前浏览器暂不支持立体展台，已切换为平面釉色预览</p>
    </div>

    <div class="stage-3d-top">
      <span class="stage-badge">{{ loadingModel ? '模型加载中...' : statusText }}</span>
      <div class="zoom-controls" aria-label="视角缩放">
        <button type="button" class="zoom-btn" title="拉近视角" aria-label="拉近视角" @click="adjustZoom(-0.55)">＋</button>
        <button type="button" class="zoom-btn" title="拉远视角" aria-label="拉远视角" @click="adjustZoom(0.55)">－</button>
      </div>
    </div>

    <div class="stage-3d-controls">
      <div class="stage-ctrl-row">
        <div class="ctrl-group">
          <button
            v-for="s in shapes"
            :key="s.key"
            class="glass-btn"
            :class="{ active: shape === s.key }"
            @click="selectShape(s.key)"
          >
            {{ s.label }}
          </button>
        </div>
        <div class="ctrl-group">
          <button
            v-for="m in materials"
            :key="m.key"
            class="glass-btn"
            :class="{ active: matType === m.key }"
            @click="selectMaterial(m.key)"
          >
            {{ m.label }}
          </button>
        </div>
      </div>

      <div v-if="!compact" class="stage-ctrl-row">
        <span style="font-size: 12px; opacity: 0.85">快速试色：</span>
        <div class="quick-dots">
          <button
            v-for="c in quickColors"
            :key="c.id"
            class="quick-dot"
            :class="{ active: displayColor.id === c.id }"
            :style="{ background: c.hex }"
            :title="`${c.name} ${c.hex.toUpperCase()}`"
            @click="previewColor(c)"
          ></button>
        </div>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.stage-3d-card {
  border-radius: var(--radius);
  border: 1.5px solid var(--border-ink);
  background: radial-gradient(circle at 50% 42%, #312c28 0%, #161311 100%);
  color: #f7f4ed;
  position: relative;
  overflow: hidden;
  min-height: 430px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-shadow: var(--shadow-editorial);
}

.stage-3d-card.compact {
  min-height: 270px;
  border-radius: 0;
  border: none;
  box-shadow: none;
}

.stage-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  cursor: grab;
  display: block;
  touch-action: none;
}

.stage-canvas:active {
  cursor: grabbing;
}

.fallback-orb {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.45);
  box-shadow: inset -12px -14px 26px rgba(0, 0, 0, 0.35), inset 10px 10px 20px rgba(255, 255, 255, 0.3);
}

.stage-3d-top {
  position: relative;
  z-index: 2;
  padding: 12px 14px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  pointer-events: none;
}

.zoom-controls {
  display: inline-flex;
  gap: 4px;
  pointer-events: auto;
}

.zoom-btn {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(255, 255, 255, 0.1);
  color: #faf6f0;
  font-size: 13px;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
  backdrop-filter: blur(6px);
  transition: background 0.18s ease, border-color 0.18s ease;
}

.zoom-btn:hover {
  background: var(--seal-red);
  border-color: #faf6f0;
}

.stage-badge {
  font-size: 11px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.18);
}

.stage-3d-controls {
  position: relative;
  z-index: 2;
  padding: 12px 14px;
  background: linear-gradient(to top, rgba(16, 14, 12, 0.92), rgba(16, 14, 12, 0));
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stage-ctrl-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.ctrl-group {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
}

.glass-btn {
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(255, 255, 255, 0.08);
  color: #f3eee6;
  font-size: 11px;
  padding: 4px 9px;
  border-radius: 999px;
  cursor: pointer;
  backdrop-filter: blur(6px);
  transition: all 0.2s ease;
}

.glass-btn:hover,
.glass-btn.active {
  background: var(--seal-red);
  border-color: #faf6f0;
  color: #fff;
}

.quick-dots {
  display: flex;
  gap: 8px;
}

.quick-dot {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.72);
  cursor: pointer;
  transition: transform 0.2s ease;
}

.quick-dot:hover,
.quick-dot.active {
  transform: scale(1.22);
  border-color: #faf6f0;
  box-shadow: 0 0 0 2px rgba(250, 246, 240, 0.35);
}
</style>
