import { defineStore, acceptHMRUpdate } from 'pinia'
import { ref, computed } from 'vue'
import { COLORS, getColorById } from '@/data/colors'
import { DEFAULT_LEADERBOARD } from '@/data/museumData'
import { hexToRgb, isLightColor } from '@/utils/colorMath'

const STORAGE_KEYS = {
  theme: 'huijing_current_color',
  favorites: 'huijing_favs',
  notes: 'huijing_notes',
  leaderboard: 'huijing_quiz_leaderboard'
}

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 忽略隐私模式或配额限制
  }
}

function normalizeNotes(raw) {
  if (Array.isArray(raw)) {
    return raw
      .filter((item) => item && typeof item.text === 'string' && item.text.trim().length > 0)
      .map((item, idx) => ({
        id: item.id || `note-${idx}`,
        colorId: item.colorId || COLORS[0].id,
        text: item.text.trim(),
        createdAt: item.createdAt || ''
      }))
  }
  if (raw && typeof raw === 'object') {
    return Object.entries(raw)
      .filter(([, text]) => typeof text === 'string' && text.trim().length > 0)
      .map(([colorId, text]) => ({
        id: `legacy-${colorId}`,
        colorId,
        text: text.trim(),
        createdAt: ''
      }))
  }
  return []
}

function formatNoteTime(date = new Date()) {
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${m}-${d} ${hh}:${mm}`
}

function normalizeLeaderboard(raw) {
  if (!Array.isArray(raw)) {
    return DEFAULT_LEADERBOARD.map((item) => ({ ...item }))
  }
  const cleaned = raw
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : '绘境雅客',
      score: Number(item.score) || 0,
      total: Number(item.total) || 5,
      time: Number(item.time) || 1,
      rank: typeof item.rank === 'string' && item.rank ? item.rank : '辨色学徒'
    }))
  return cleaned.length ? cleaned : DEFAULT_LEADERBOARD.map((item) => ({ ...item }))
}

export const useThemeStore = defineStore('theme', () => {
  const currentColorId = ref(readStorage(STORAGE_KEYS.theme, 'tianqing'))
  const previousColorId = ref(currentColorId.value === 'yuebai' ? 'tianqing' : 'yuebai')
  const activeCarrier = ref('fan')
  const compareStamp = ref(0)
  const favorites = ref(readStorage(STORAGE_KEYS.favorites, ['tianqing', 'zhusha', 'shilv', 'chabai']))
  const notes = ref(normalizeNotes(readStorage(STORAGE_KEYS.notes, [])))
  const quizLeaderboard = ref(normalizeLeaderboard(readStorage(STORAGE_KEYS.leaderboard, null)))

  const miniStageOpen = ref(false)
  const toastMessage = ref('')
  const toastVisible = ref(false)
  let toastTimer = null

  const currentColor = computed(() => getColorById(currentColorId.value))
  const previousColor = computed(() => getColorById(previousColorId.value))
  const favoriteColors = computed(() => favorites.value.map((id) => getColorById(id)))
  const notedEntries = computed(() =>
    notes.value.map((entry) => ({
      id: entry.id,
      color: getColorById(entry.colorId),
      text: entry.text,
      createdAt: entry.createdAt
    }))
  )

  function showToast(msg) {
    toastMessage.value = msg
    toastVisible.value = true
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
      toastVisible.value = false
    }, 2300)
  }

  /**
   * 同步 CSS 变量 --theme 与 --theme-rgb，自动进行亮度校验以保证界面可读性
   */
  function syncCssTheme(color) {
    const safeHex = isLightColor(color.hex, 0.56) ? '#4a6b7c' : color.hex
    const rgb = hexToRgb(safeHex)
    document.documentElement.style.setProperty('--theme', safeHex)
    document.documentElement.style.setProperty('--theme-rgb', `${rgb.r}, ${rgb.g}, ${rgb.b}`)
    document.documentElement.style.setProperty('--glaze-raw', color.hex)
  }

  function applyTheme(colorOrId, silent = false, openPreview = true) {
    const color = typeof colorOrId === 'string' ? getColorById(colorOrId) : colorOrId || COLORS[0]
    if (color.id !== currentColorId.value) {
      previousColorId.value = currentColorId.value
    }
    currentColorId.value = color.id
    writeStorage(STORAGE_KEYS.theme, color.id)
    syncCssTheme(color)
    compareStamp.value += 1
    if (openPreview) {
      miniStageOpen.value = true
    }
    if (!silent) {
      showToast(`已试色「${color.name}」${color.hex.toUpperCase()}`)
    }
  }

  function swapCompareColors() {
    const prev = previousColorId.value
    const cur = currentColorId.value
    if (prev === cur) return
    previousColorId.value = cur
    currentColorId.value = prev
    writeStorage(STORAGE_KEYS.theme, prev)
    syncCssTheme(currentColor.value)
    showToast(`已互换对照：左「${previousColor.value.name}」 / 右「${currentColor.value.name}」`)
  }

  function setCompareColor(side, colorOrId) {
    const color = typeof colorOrId === 'string' ? getColorById(colorOrId) : colorOrId
    if (!color) return
    if (side === 'left') {
      previousColorId.value = color.id
      showToast(`已将左侧对照色设为「${color.name}」`)
    } else {
      currentColorId.value = color.id
      writeStorage(STORAGE_KEYS.theme, color.id)
      syncCssTheme(color)
      compareStamp.value += 1
      showToast(`已将右侧试色设为「${color.name}」`)
    }
  }

  function setActiveCarrier(key) {
    if (['fan', 'bowl', 'jade', 'crystal'].includes(key)) {
      activeCarrier.value = key
    }
  }

  function initTheme() {
    syncCssTheme(currentColor.value)
  }

  function isFavorite(id) {
    return favorites.value.includes(id)
  }

  function toggleFavorite(id) {
    const idx = favorites.value.indexOf(id)
    const color = getColorById(id)
    if (idx >= 0) {
      favorites.value.splice(idx, 1)
      showToast(`已将「${color.name}」移出我的色单`)
    } else {
      favorites.value.push(id)
      showToast(`已收藏「${color.name}」至我的色单`)
    }
    writeStorage(STORAGE_KEYS.favorites, favorites.value)
  }

  function addFavoritesBatch(ids, tip) {
    const merged = Array.from(new Set([...favorites.value, ...ids]))
    favorites.value = merged
    writeStorage(STORAGE_KEYS.favorites, favorites.value)
    if (tip) showToast(tip)
  }

  function replaceFavorites(ids, tip) {
    favorites.value = Array.from(new Set(ids))
    writeStorage(STORAGE_KEYS.favorites, favorites.value)
    if (tip) showToast(tip)
  }

  function clearFavorites() {
    favorites.value = []
    writeStorage(STORAGE_KEYS.favorites, [])
    showToast('已清空我的色单')
  }

  function saveNote(colorId, text, silent = false) {
    const trimmed = typeof text === 'string' ? text.trim() : ''
    if (!trimmed) {
      if (!silent) showToast('请先输入研学笔记内容')
      return false
    }
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      colorId,
      text: trimmed,
      createdAt: formatNoteTime()
    }
    notes.value = [entry, ...notes.value]
    writeStorage(STORAGE_KEYS.notes, notes.value)
    if (!silent) showToast('研学笔记已保存')
    return true
  }

  function updateNote(noteId, text, silent = false) {
    const trimmed = typeof text === 'string' ? text.trim() : ''
    if (!trimmed) {
      if (!silent) showToast('请先输入研学笔记内容')
      return false
    }
    const exists = notes.value.some((item) => item.id === noteId)
    if (!exists) {
      return false
    }
    notes.value = notes.value.map((item) =>
      item.id === noteId
        ? { ...item, text: trimmed, createdAt: formatNoteTime() }
        : item
    )
    writeStorage(STORAGE_KEYS.notes, notes.value)
    if (!silent) showToast('研学笔记已更新')
    return true
  }

  function removeNote(noteId) {
    notes.value = notes.value.filter((item) => item.id !== noteId)
    writeStorage(STORAGE_KEYS.notes, notes.value)
    showToast('已删除该条笔记')
  }

  function addLeaderboardRecord(record) {
    const base = normalizeLeaderboard(quizLeaderboard.value)
    const entry = {
      name: typeof record?.name === 'string' && record.name.trim() ? record.name.trim() : '绘境雅客',
      score: Number(record?.score) || 0,
      total: Number(record?.total) || 5,
      time: Number(record?.time) || 1,
      rank: typeof record?.rank === 'string' && record.rank ? record.rank : '辨色学徒'
    }
    const next = [...base, entry].sort((a, b) => {
      const rateA = a.score / (a.total || 5)
      const rateB = b.score / (b.total || 5)
      return rateB - rateA || b.score - a.score || a.time - b.time
    })
    quizLeaderboard.value = next.slice(0, 15)
    writeStorage(STORAGE_KEYS.leaderboard, quizLeaderboard.value)
    const rankIndex = quizLeaderboard.value.indexOf(entry)
    return { entered: rankIndex !== -1, rankPosition: rankIndex + 1, entry }
  }

  function resetLeaderboard() {
    quizLeaderboard.value = DEFAULT_LEADERBOARD.map((item) => ({ ...item }))
    writeStorage(STORAGE_KEYS.leaderboard, quizLeaderboard.value)
    showToast('已重置丹青辨色段位榜')
  }

  async function copyText(text, tip) {
    try {
      await navigator.clipboard.writeText(text)
      showToast(tip || `已复制 ${text}`)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      showToast(tip || `已复制 ${text}`)
    }
  }

  return {
    currentColorId,
    currentColor,
    previousColorId,
    previousColor,
    activeCarrier,
    compareStamp,
    favorites,
    favoriteColors,
    notes,
    notedEntries,
    quizLeaderboard,
    miniStageOpen,
    toastMessage,
    toastVisible,
    initTheme,
    applyTheme,
    swapCompareColors,
    setCompareColor,
    setActiveCarrier,
    showToast,
    isFavorite,
    toggleFavorite,
    addFavoritesBatch,
    replaceFavorites,
    clearFavorites,
    saveNote,
    updateNote,
    removeNote,
    addLeaderboardRecord,
    resetLeaderboard,
    copyText
  }
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useThemeStore, import.meta.hot))
}
