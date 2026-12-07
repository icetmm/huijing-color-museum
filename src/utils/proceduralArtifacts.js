import * as THREE from 'three'

/**
 * 生产级程序化东方试色器物与特色材质贴图
 * 包含：宋式折扇、宋瓷葵口茶盏，以及冰裂开片釉、敦煌泥金岩彩贴图（模块级懒加载缓存）
 */

export function buildFoldingFanGroup(mainMat, woodMat, goldMat) {
  const group = new THREE.Group()
  const folds = 18
  const startAngle = (-66 * Math.PI) / 180
  const endAngle = (66 * Math.PI) / 180
  const rInner = 0.62
  const rOuter = 1.82
  const pivotY = -1.05
  const pleatDepth = 0.055

  const positions = []
  const uvs = []
  const indices = []

  const radialSteps = 10
  for (let i = 0; i <= folds; i++) {
    const t = i / folds
    const ang = startAngle + (endAngle - startAngle) * t
    const zOffset = i % 2 === 0 ? pleatDepth : -pleatDepth

    for (let j = 0; j <= radialSteps; j++) {
      const rt = j / radialSteps
      const r = rInner + (rOuter - rInner) * rt
      const z = zOffset * (0.45 + 0.55 * rt)
      const x = Math.sin(ang) * r
      const y = pivotY + Math.cos(ang) * r
      positions.push(x, y, z)
      uvs.push(t, rt)
    }
  }

  const stride = radialSteps + 1
  for (let i = 0; i < folds; i++) {
    for (let j = 0; j < radialSteps; j++) {
      const a = i * stride + j
      const b = (i + 1) * stride + j
      const c = (i + 1) * stride + (j + 1)
      const d = i * stride + (j + 1)
      indices.push(a, b, c, a, c, d)
    }
  }

  const fanGeo = new THREE.BufferGeometry()
  fanGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  fanGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  fanGeo.setIndex(indices)
  fanGeo.computeVertexNormals()

  const fanMesh = new THREE.Mesh(fanGeo, mainMat)
  fanMesh.userData.isMainColorTarget = true
  fanMesh.castShadow = true
  fanMesh.receiveShadow = true
  group.add(fanMesh)

  const ribGeo = new THREE.BoxGeometry(0.022, 1.38, 0.012)
  const guardGeo = new THREE.BoxGeometry(0.068, 1.88, 0.036)

  for (let i = 0; i <= folds; i++) {
    const t = i / folds
    const ang = startAngle + (endAngle - startAngle) * t
    const isGuard = i === 0 || i === folds
    const mesh = new THREE.Mesh(isGuard ? guardGeo : ribGeo, woodMat)
    const len = isGuard ? 1.88 : 1.38
    const centerR = len / 2 - 0.04
    mesh.position.set(
      Math.sin(ang) * centerR,
      pivotY + Math.cos(ang) * centerR,
      isGuard ? (i === 0 ? 0.048 : -0.048) : i % 2 === 0 ? 0.016 : -0.016
    )
    mesh.rotation.z = -ang
    mesh.userData.preserveMaterial = true
    group.add(mesh)
  }

  const pinGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.14, 24)
  const pin = new THREE.Mesh(pinGeo, goldMat)
  pin.rotation.x = Math.PI / 2
  pin.position.set(0, pivotY + 0.04, 0)
  pin.userData.preserveMaterial = true
  group.add(pin)

  group.rotation.x = -0.14
  group.userData.isProcedural = true
  return group
}

export function buildLotusBowlGroup(mainMat) {
  const group = new THREE.Group()

  const profile = [
    [0.01, -0.58],
    [0.44, -0.58],
    [0.47, -0.66],
    [0.57, -0.66],
    [0.59, -0.55],
    [0.64, -0.44],
    [0.82, -0.26],
    [1.04, -0.04],
    [1.22, 0.22],
    [1.33, 0.48],
    [1.38, 0.66],
    [1.36, 0.72],
    [1.3, 0.71],
    [1.21, 0.48],
    [1.08, 0.2],
    [0.88, -0.08],
    [0.64, -0.32],
    [0.36, -0.46],
    [0.01, -0.49]
  ]

  const segs = 120
  const rings = profile.length
  const positions = []
  const uvs = []
  const indices = []

  for (let rIdx = 0; rIdx < rings; rIdx++) {
    const [rBase, yBase] = profile[rIdx]
    const v = rIdx / (rings - 1)
    for (let s = 0; s <= segs; s++) {
      const u = s / segs
      const theta = u * Math.PI * 2
      let r = rBase
      let y = yBase

      if (yBase > -0.35 && rBase > 0.55) {
        const hNorm = Math.max(0, Math.min(1, (yBase + 0.35) / 1.07))
        const petalWave = Math.abs(Math.cos(theta * 3)) ** 0.72
        const notch = Math.pow(Math.abs(Math.sin(theta * 3)), 6)
        r += (0.055 * petalWave - 0.032 * notch) * hNorm
        if (yBase > 0.48) {
          y -= 0.048 * notch * Math.min(1, (yBase - 0.48) / 0.24)
        }
      }

      positions.push(Math.cos(theta) * r, y, Math.sin(theta) * r)
      uvs.push(u * 2, v)
    }
  }

  const rowLen = segs + 1
  for (let rIdx = 0; rIdx < rings - 1; rIdx++) {
    for (let s = 0; s < segs; s++) {
      const a = rIdx * rowLen + s
      const b = (rIdx + 1) * rowLen + s
      const c = (rIdx + 1) * rowLen + (s + 1)
      const d = rIdx * rowLen + (s + 1)
      indices.push(a, c, b, a, d, c)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()

  const bowl = new THREE.Mesh(geo, mainMat)
  bowl.userData.isMainColorTarget = true
  bowl.castShadow = true
  bowl.receiveShadow = true
  bowl.rotation.x = 0.28
  bowl.position.y = 0.08
  group.add(bowl)
  group.userData.isProcedural = true
  return group
}

export function disposeProceduralGroup(obj) {
  if (!obj || !obj.userData?.isProcedural) return
  const disposed = new Set()
  obj.traverse((child) => {
    if (child.isMesh && child.geometry && !disposed.has(child.geometry)) {
      child.geometry.dispose()
      disposed.add(child.geometry)
    }
  })
}

let cachedCrackle = null
export function getCrackleTextures() {
  if (cachedCrackle) return cachedCrackle
  const size = 512
  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = size
  bumpCanvas.height = size
  const bCtx = bumpCanvas.getContext('2d')

  const sites = []
  let seed = 4219
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  const count = 42
  for (let i = 0; i < count; i++) {
    sites.push({ x: rand() * size, y: rand() * size })
  }

  const imgData = bCtx.createImageData(size, size)
  const data = imgData.data
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let d1 = Infinity
      let d2 = Infinity
      for (let i = 0; i < count; i++) {
        let dx = Math.abs(x - sites[i].x)
        let dy = Math.abs(y - sites[i].y)
        if (dx > size / 2) dx = size - dx
        if (dy > size / 2) dy = size - dy
        const d = Math.sqrt(dx * dx + dy * dy)
        if (d < d1) {
          d2 = d1
          d1 = d
        } else if (d < d2) {
          d2 = d
        }
      }
      const edge = d2 - d1
      const crack = edge < 2.2 ? Math.max(40, Math.round((edge / 2.2) * 215)) : 242
      const idx = (y * size + x) * 4
      data[idx] = crack
      data[idx + 1] = crack
      data[idx + 2] = crack
      data[idx + 3] = 255
    }
  }
  bCtx.putImageData(imgData, 0, 0)

  const bumpTex = new THREE.CanvasTexture(bumpCanvas)
  bumpTex.wrapS = THREE.RepeatWrapping
  bumpTex.wrapT = THREE.RepeatWrapping
  bumpTex.repeat.set(2, 2)
  cachedCrackle = { bumpTex }
  return cachedCrackle
}

let cachedDunhuang = null
export function getDunhuangGoldTextures() {
  if (cachedDunhuang) return cachedDunhuang
  const size = 512
  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = size
  bumpCanvas.height = size
  const bCtx = bumpCanvas.getContext('2d')

  const metalCanvas = document.createElement('canvas')
  metalCanvas.width = size
  metalCanvas.height = size
  const mCtx = metalCanvas.getContext('2d')

  const bImg = bCtx.createImageData(size, size)
  const mImg = mCtx.createImageData(size, size)
  let seed = 8831
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }

  for (let i = 0; i < size * size; i++) {
    const grain = 105 + Math.floor(rand() * 110)
    const idx = i * 4
    bImg.data[idx] = grain
    bImg.data[idx + 1] = grain
    bImg.data[idx + 2] = grain
    bImg.data[idx + 3] = 255

    const isGold = rand() > 0.965
    const mv = isGold ? 245 : 22
    mImg.data[idx] = mv
    mImg.data[idx + 1] = mv
    mImg.data[idx + 2] = mv
    mImg.data[idx + 3] = 255
  }

  bCtx.putImageData(bImg, 0, 0)
  mCtx.putImageData(mImg, 0, 0)

  const bumpTex = new THREE.CanvasTexture(bumpCanvas)
  bumpTex.wrapS = THREE.RepeatWrapping
  bumpTex.wrapT = THREE.RepeatWrapping
  bumpTex.repeat.set(2.5, 2.5)

  const metalTex = new THREE.CanvasTexture(metalCanvas)
  metalTex.wrapS = THREE.RepeatWrapping
  metalTex.wrapT = THREE.RepeatWrapping
  metalTex.repeat.set(2.5, 2.5)

  cachedDunhuang = { bumpTex, metalTex }
  return cachedDunhuang
}
