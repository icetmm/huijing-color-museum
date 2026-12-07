import { hexToRgb, rgbToHex, isLightColor } from '@/utils/colorMath'

export const CARRIER_OPTIONS = [
  { key: 'fan', label: '宋式折扇', shortLabel: '折扇' },
  { key: 'bowl', label: '葵口茶盏', shortLabel: '茶盏' },
  { key: 'jade', label: '汉代玉璧', shortLabel: '玉璧' },
  { key: 'crystal', label: '矿物晶簇', shortLabel: '晶簇' }
]

export function mixHex(hexA, hexB, weightB) {
  const a = hexToRgb(hexA)
  const b = hexToRgb(hexB)
  return rgbToHex(
    a.r * (1 - weightB) + b.r * weightB,
    a.g * (1 - weightB) + b.g * weightB,
    a.b * (1 - weightB) + b.b * weightB
  )
}

/**
 * 构建四件东方试色器物的 2D 矢量 SVG（宋式折扇、葵口茶盏、汉代玉璧、矿物晶簇）
 */
export function buildCarrierSVG(key, color, size = 'lg') {
  const hex = color.hex
  const light = mixHex(hex, '#f8f4ec', 0.48)
  const soft = mixHex(hex, '#f8f4ec', 0.24)
  const deep = mixHex(hex, '#1f1814', 0.36)
  const rim = isLightColor(hex, 0.5) ? '#5a4a3f' : '#faf6f0'
  const w = size === 'sm' ? 62 : size === 'lg' ? 148 : 108
  const h = size === 'sm' ? 52 : size === 'lg' ? 116 : 90

  if (key === 'bowl') {
    return `<svg viewBox="0 0 140 106" width="${w}" height="${h}" aria-hidden="true">
      <ellipse cx="70" cy="88" rx="28" ry="5" fill="#3a2f28" fill-opacity="0.14"/>
      <path d="M47 78 L51 86 Q70 90 89 86 L93 78 Z" fill="${deep}" stroke="#3a2f28" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M22 40 C24 64 40 80 70 80 C100 80 116 64 118 40 C108 32 95 28 70 28 C45 28 32 32 22 40 Z" fill="${hex}" stroke="#3a2f28" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M22 40 Q36 30 50 36 Q70 26 90 36 Q104 30 118 40 Q104 51 90 47 Q70 54 50 47 Q36 51 22 40 Z" fill="${light}" stroke="#3a2f28" stroke-width="1.6" stroke-linejoin="round"/>
      <ellipse cx="70" cy="41" rx="26" ry="7.5" fill="${deep}" fill-opacity="0.32"/>
      <path d="M34 52 C38 63 48 70 60 72" fill="none" stroke="${rim}" stroke-opacity="0.46" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`
  }

  if (key === 'jade') {
    return `<svg viewBox="0 0 140 106" width="${w}" height="${h}" aria-hidden="true">
      <ellipse cx="70" cy="95" rx="34" ry="4.5" fill="#3a2f28" fill-opacity="0.14"/>
      <circle cx="70" cy="52" r="39" fill="${hex}" stroke="#3a2f28" stroke-width="1.9"/>
      <path d="M40 28 A38 38 0 0 1 92 22" fill="none" stroke="${light}" stroke-width="6.5" stroke-linecap="round" opacity="0.52"/>
      <circle cx="70" cy="52" r="33" fill="none" stroke="#3a2f28" stroke-width="1" stroke-dasharray="2.4 2.4" opacity="0.55"/>
      <circle cx="70" cy="52" r="20" fill="none" stroke="${rim}" stroke-opacity="0.45" stroke-width="1.1"/>
      <g fill="${rim}" fill-opacity="0.58">
        <circle cx="70" cy="24" r="2"/><circle cx="90" cy="32" r="2"/><circle cx="98" cy="52" r="2"/>
        <circle cx="90" cy="72" r="2"/><circle cx="70" cy="80" r="2"/><circle cx="50" cy="72" r="2"/>
        <circle cx="42" cy="52" r="2"/><circle cx="50" cy="32" r="2"/>
      </g>
      <circle cx="70" cy="52" r="14" fill="#efe9df" stroke="#3a2f28" stroke-width="1.8"/>
    </svg>`
  }

  if (key === 'crystal') {
    return `<svg viewBox="0 0 140 106" width="${w}" height="${h}" aria-hidden="true">
      <path d="M30 88 L42 74 L98 74 L110 88 Z" fill="#463b34" stroke="#3a2f28" stroke-width="1.7" stroke-linejoin="round"/>
      <polygon points="44,77 32,42 41,30 53,42 58,77" fill="${deep}" stroke="#3a2f28" stroke-width="1.6" stroke-linejoin="round"/>
      <polygon points="84,77 95,38 106,28 112,42 98,77" fill="${soft}" stroke="#3a2f28" stroke-width="1.6" stroke-linejoin="round"/>
      <polygon points="56,79 53,26 70,11 86,26 83,79" fill="${hex}" stroke="#3a2f28" stroke-width="1.8" stroke-linejoin="round"/>
      <polygon points="56,79 53,26 70,11 70,79" fill="${light}" fill-opacity="0.34"/>
      <polygon points="70,11 86,26 83,79 70,79" fill="${deep}" fill-opacity="0.22"/>
      <line x1="70" y1="11" x2="70" y2="79" stroke="#3a2f28" stroke-width="1.2" opacity="0.65"/>
      <polygon points="62,82 70,48 80,44 88,54 80,82" fill="${light}" stroke="#3a2f28" stroke-width="1.5" stroke-linejoin="round"/>
    </svg>`
  }

  // 默认：宋式折扇 (fan)
  return `<svg viewBox="0 0 140 106" width="${w}" height="${h}" aria-hidden="true">
    <path d="M70 89 L14 36 A76 76 0 0 1 126 36 Z" fill="${hex}" stroke="#3a2f28" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M70 89 L26 24 A76 76 0 0 1 44 16 L70 89 Z" fill="${light}" fill-opacity="0.34"/>
    <path d="M70 89 L60 12 A76 76 0 0 1 80 12 L70 89 Z" fill="${soft}" fill-opacity="0.28"/>
    <path d="M70 89 L96 16 A76 76 0 0 1 114 24 L70 89 Z" fill="${deep}" fill-opacity="0.26"/>
    <path d="M70 89 L46 61 A34 34 0 0 1 94 61 Z" fill="#efe9df" stroke="#3a2f28" stroke-width="1.4"/>
    <g stroke="#3a2f28" stroke-width="1.15" opacity="0.62">
      <line x1="70" y1="89" x2="26" y2="25"/>
      <line x1="70" y1="89" x2="43" y2="16"/>
      <line x1="70" y1="89" x2="61" y2="12"/>
      <line x1="70" y1="89" x2="79" y2="12"/>
      <line x1="70" y1="89" x2="97" y2="16"/>
      <line x1="70" y1="89" x2="114" y2="25"/>
    </g>
    <circle cx="70" cy="89" r="4.5" fill="#d4a448" stroke="#3a2f28" stroke-width="1.5"/>
  </svg>`
}
