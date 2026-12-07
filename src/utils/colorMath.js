/**
 * 色彩光学、无障碍对比度与感知色差工具函数
 */

export function hexToRgb(hex) {
  const h = String(hex || '#2b73af').replace('#', '').trim()
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0')
  return {
    r: parseInt(full.slice(0, 2), 16) || 0,
    g: parseInt(full.slice(2, 4), 16) || 0,
    b: parseInt(full.slice(4, 6), 16) || 0
  }
}

export function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  )
}

export function rgbToHsl({ r, g, b }) {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  let h = 0
  let s = 0
  const l = (max + min) / 2

  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6
    else if (max === gn) h = ((bn - rn) / d + 2) / 6
    else h = ((rn - gn) / d + 4) / 6
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  }
}

/**
 * WCAG 2.1 相对亮度计算
 */
export function relativeLuminance({ r, g, b }) {
  const linear = [r, g, b].map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}

export function contrastRatio(hex1, hex2) {
  const l1 = relativeLuminance(hexToRgb(hex1))
  const l2 = relativeLuminance(hexToRgb(hex2))
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

export function isLightColor(hex, threshold = 0.42) {
  return relativeLuminance(hexToRgb(hex)) > threshold
}

/**
 * WCAG 2.1 大白话可读性评估
 */
export function evaluateWcag(ratio) {
  if (ratio >= 7) {
    return {
      level: '极佳',
      label: '极清晰 · 长文友好',
      desc: '明暗对比极佳，非常适合长文阅读与高清晰展示。',
      tone: 'excellent'
    }
  }
  if (ratio >= 4.5) {
    return {
      level: '优良',
      label: '清晰可读 · 适合正文',
      desc: '明暗层次均衡，满足日常正文与印刷常规阅读需求。',
      tone: 'good'
    }
  }
  if (ratio >= 3) {
    return {
      level: '适中',
      label: '仅适合大标题',
      desc: '仅建议用于大号标题、装饰图标或粗体标语，不宜作小字正文。',
      tone: 'warn'
    }
  }
  return {
    level: '偏弱',
    label: '偏淡难辨',
    desc: '明暗反差不足，易造成阅读疲劳，建议换用深色或浅色传统色搭配。',
    tone: 'fail'
  }
}

/**
 * 感知加权欧氏色差（Redmean 算法，近似人眼 CIELAB 感知）
 */
export function colorDistance(c1, c2) {
  const rmean = (c1.r + c2.r) / 2
  const dr = c1.r - c2.r
  const dg = c1.g - c2.g
  const db = c1.b - c2.b
  return Math.sqrt((((512 + rmean) * dr * dr) >> 8) + 4 * dg * dg + (((767 - rmean) * db * db) >> 8))
}

/**
 * 查找最接近的中国传统色
 */
export function findNearestTraditionalColor(rgb, colors, excludeIds = new Set()) {
  let best = colors[0]
  let minDist = Infinity
  for (const col of colors) {
    if (excludeIds.has(col.id)) continue
    const d = colorDistance(rgb, hexToRgb(col.hex))
    if (d < minDist) {
      minDist = d
      best = col
    }
  }
  // 估算相似度百分比（最大 Redmean 距离约 765）
  const similarity = Math.max(1, Math.min(99, Math.round((1 - minDist / 765) * 100)))
  return { color: best, distance: minDist, similarity }
}

/**
 * 智能和谐配色推荐（邻近色 + 互补色 + 三分对比色）
 */
export function getHarmoniousColors(targetColor, allColors) {
  const baseHsl = rgbToHsl(hexToRgb(targetColor.hex))
  const candidates = allColors.filter((c) => c.id !== targetColor.id).map((c) => {
    const hsl = rgbToHsl(hexToRgb(c.hex))
    let hueDiff = Math.abs(hsl.h - baseHsl.h)
    if (hueDiff > 180) hueDiff = 360 - hueDiff
    return { color: c, hsl, hueDiff, lightDiff: Math.abs(hsl.l - baseHsl.l) }
  })

  // 邻近雅韵（色相接近，明度略有层次）
  const analogous = [...candidates]
    .sort((a, b) => a.hueDiff + a.lightDiff * 0.35 - (b.hueDiff + b.lightDiff * 0.35))
    .slice(0, 2)
    .map((x) => ({ ...x.color, relation: '邻近雅韵' }))

  // 撞色互补（色相接近 180°）
  const complementary = [...candidates]
    .sort((a, b) => Math.abs(180 - a.hueDiff) - Math.abs(180 - b.hueDiff))
    .slice(0, 2)
    .map((x) => ({ ...x.color, relation: '互补撞色' }))

  // 留白调和（高明度低饱和素色，或深墨压阵）
  const balanceTarget = baseHsl.l > 55 ? 18 : 88
  const balance = [...candidates]
    .sort((a, b) => Math.abs(a.hsl.l - balanceTarget) + a.hsl.s * 0.4 - (Math.abs(b.hsl.l - balanceTarget) + b.hsl.s * 0.4))
    .slice(0, 1)
    .map((x) => ({ ...x.color, relation: baseHsl.l > 55 ? '徽墨压阵' : '宣纸留白' }))

  const seen = new Set()
  return [...analogous, ...complementary, ...balance].filter((c) => {
    if (seen.has(c.id)) return false
    seen.add(c.id)
    return true
  })
}
