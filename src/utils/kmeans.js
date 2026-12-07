/**
 * 前端 Canvas 像素采样 + K-Means 聚类提取画面主色
 * 以及三幅内置东方意境示例图生成（青绿山水 / 敦煌大漠 / 江南春色）
 */
import { rgbToHex, colorDistance, findNearestTraditionalColor } from './colorMath'

/**
 * 从 Canvas 提取 k 个主色（K-Means 聚类）
 */
export function extractDominantColors(canvas, k = 5, maxIter = 12) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const { width, height } = canvas
  if (!width || !height) return []

  const data = ctx.getImageData(0, 0, width, height).data
  const pixels = []
  const totalPixels = width * height
  // 采样步长控制在约 2500~4000 个像素点，保证实时流畅
  const step = Math.max(1, Math.floor(totalPixels / 3200))

  for (let i = 0; i < totalPixels; i += step) {
    const idx = i * 4
    const a = data[idx + 3]
    if (a < 128) continue
    pixels.push({ r: data[idx], g: data[idx + 1], b: data[idx + 2] })
  }

  if (pixels.length === 0) return []

  // 使用 K-Means++ 思想挑选初始聚类中心，避免局部最优与重复主色
  const centroids = [pixels[Math.floor(pixels.length / 2)]]
  while (centroids.length < k && centroids.length < pixels.length) {
    let farthest = pixels[0]
    let maxMinDist = -1
    for (let i = 0; i < pixels.length; i += 3) {
      const p = pixels[i]
      let minD = Infinity
      for (const c of centroids) {
        const d = colorDistance(p, c)
        if (d < minD) minD = d
      }
      if (minD > maxMinDist) {
        maxMinDist = minD
        farthest = p
      }
    }
    centroids.push({ ...farthest })
  }

  let clusters = []
  for (let iter = 0; iter < maxIter; iter++) {
    clusters = Array.from({ length: centroids.length }, () => [])
    for (const p of pixels) {
      let bestIdx = 0
      let bestDist = Infinity
      for (let cIdx = 0; cIdx < centroids.length; cIdx++) {
        const d = colorDistance(p, centroids[cIdx])
        if (d < bestDist) {
          bestDist = d
          bestIdx = cIdx
        }
      }
      clusters[bestIdx].push(p)
    }

    let converged = true
    for (let cIdx = 0; cIdx < centroids.length; cIdx++) {
      const pts = clusters[cIdx]
      if (!pts.length) continue
      let sr = 0
      let sg = 0
      let sb = 0
      for (const p of pts) {
        sr += p.r
        sg += p.g
        sb += p.b
      }
      const next = {
        r: Math.round(sr / pts.length),
        g: Math.round(sg / pts.length),
        b: Math.round(sb / pts.length)
      }
      if (colorDistance(next, centroids[cIdx]) > 2) converged = false
      centroids[cIdx] = next
    }
    if (converged) break
  }

  const totalCount = pixels.length
  return centroids
    .map((c, idx) => ({
      rgb: c,
      hex: rgbToHex(c.r, c.g, c.b),
      ratio: Math.round(((clusters[idx]?.length || 0) / totalCount) * 100)
    }))
    .sort((a, b) => b.ratio - a.ratio)
}

/**
 * 提取主色并一一匹配不重复的中国传统色
 */
export function matchCanvasToTraditionalColors(canvas, traditionalColors, k = 5) {
  const dominant = extractDominantColors(canvas, k)
  const used = new Set()
  return dominant.map((item) => {
    const match = findNearestTraditionalColor(item.rgb, traditionalColors, used)
    used.add(match.color.id)
    return {
      sourceHex: item.hex,
      sourceRgb: item.rgb,
      ratio: item.ratio,
      matched: match.color,
      similarity: match.similarity
    }
  })
}

/**
 * 绘制内置东方意境示例图到目标 Canvas
 */
export function drawPoeticSample(canvas, preset = 'palace') {
  const w = 520
  const h = 320
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  if (preset === 'palace' || preset === 'dunhuang') {
    // 紫禁红墙雪霁意境兜底
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#2b73af')
    sky.addColorStop(0.5, '#d6ecf0')
    sky.addColorStop(0.55, '#c02c38')
    sky.addColorStop(1, '#9c4b41')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#e28b2c'
    ctx.fillRect(0, 154, w, 24)
    ctx.fillStyle = '#f8f4ec'
    ctx.fillRect(0, 146, w, 10)
  } else if (preset === 'hanfu' || preset === 'landscape') {
    // 宋韵汉服清雅色带兜底
    const bg = ctx.createLinearGradient(0, 0, w, h)
    bg.addColorStop(0, '#ebe3cf')
    bg.addColorStop(0.45, '#68b88e')
    bg.addColorStop(0.72, '#db5a6b')
    bg.addColorStop(1, '#30475e')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
  } else {
    // 宋画瑞鹤天青绢本意境兜底
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#30475e')
    sky.addColorStop(0.6, '#577c8a')
    sky.addColorStop(1, '#9c4b41')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#f3f1e9'
    ;[120, 210, 310, 400].forEach((cx, i) => {
      ctx.beginPath()
      ctx.arc(cx, 110 + (i % 2) * 32, 18, 0, Math.PI * 2)
      ctx.fill()
    })
  }
}
