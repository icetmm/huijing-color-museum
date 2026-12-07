<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { COLORS, COLOR_MAP, getColorById } from '@/data/colors'
import {
  hexToRgb,
  rgbToHsl,
  isLightColor,
  getHarmoniousColors
} from '@/utils/colorMath'
import { useThemeStore } from '@/stores/themeStore'
import OpticalChart from '@/components/OpticalChart.vue'
import CustomSelect from '@/components/CustomSelect.vue'

const route = useRoute()
const router = useRouter()
const store = useThemeStore()

const colorSwitchOptions = COLORS.map((c) => ({
  value: c.id,
  label: `${c.name}（${c.category} · ${c.hex.toUpperCase()}）`,
  hex: c.hex
}))

const color = computed(() => getColorById(route.params.id))
const currentColorIdx = computed(() =>
  Math.max(0, COLORS.findIndex((c) => c.id === color.value.id))
)
const prevColor = computed(() => COLORS[(currentColorIdx.value - 1 + COLORS.length) % COLORS.length])
const nextColor = computed(() => COLORS[(currentColorIdx.value + 1) % COLORS.length])

const showAllNotes = ref(false)
const rgb = computed(() => hexToRgb(color.value.hex))
const hsl = computed(() => rgbToHsl(rgb.value))
const lightBanner = computed(() => isLightColor(color.value.hex, 0.45))
const harmonies = computed(() => getHarmoniousColors(color.value, COLORS))

const noteAreaRef = ref(null)
const noteInput = ref('')
const noteStatus = ref('')
const editingNoteId = ref(null)
let pendingEditEntry = null

watch(
  () => route.params.id,
  (rawId) => {
    if (typeof rawId !== 'string' || !COLOR_MAP[rawId]) {
      router.replace(`/color/${COLORS[0].id}`)
    }
  },
  { immediate: true }
)

watch(
  () => color.value.id,
  (id) => {
    if (pendingEditEntry && pendingEditEntry.color.id === id) {
      editingNoteId.value = pendingEditEntry.id
      noteInput.value = pendingEditEntry.text
      noteStatus.value = '正在编辑已有笔记'
      pendingEditEntry = null
    } else {
      // 每次打开或切换颜料档案时，研学笔记输入框始终保持空白，不回填上一次内容
      editingNoteId.value = null
      noteInput.value = ''
      noteStatus.value = ''
    }
    document.title = `${color.value.name} · 颜料档案 | 绘境`
  },
  { immediate: true }
)

const valueChips = computed(() => [
  { label: 'HEX', value: color.value.hex.toUpperCase() },
  { label: 'RGB', value: `rgb(${rgb.value.r}, ${rgb.value.g}, ${rgb.value.b})` },
  { label: 'HSL', value: `hsl(${hsl.value.h}°, ${hsl.value.s}%, ${hsl.value.l}%)` }
])

function switchColor(id) {
  router.push(`/color/${id}`)
}

function handleSaveNote() {
  if (editingNoteId.value) {
    const updated = store.updateNote(editingNoteId.value, noteInput.value)
    if (updated) {
      editingNoteId.value = null
      noteInput.value = ''
      noteStatus.value = '已更新至全部笔记'
    }
    return
  }
  const saved = store.saveNote(color.value.id, noteInput.value)
  if (saved) {
    noteInput.value = ''
    noteStatus.value = '已存入全部笔记'
  }
}

async function openSavedNoteForEdit(entry) {
  showAllNotes.value = false
  if (entry.color.id !== color.value.id) {
    pendingEditEntry = entry
    await router.push(`/color/${entry.color.id}`)
  } else {
    editingNoteId.value = entry.id
    noteInput.value = entry.text
    noteStatus.value = '正在编辑已有笔记'
  }
  await nextTick()
  noteAreaRef.value?.focus({ preventScroll: true })
}

function cancelEditNote() {
  editingNoteId.value = null
  noteInput.value = ''
  noteStatus.value = ''
}

function handleRemoveNote(noteId) {
  store.removeNote(noteId)
  if (editingNoteId.value === noteId) {
    editingNoteId.value = null
    noteInput.value = ''
    noteStatus.value = ''
  }
}
</script>

<template>
  <div class="page-container">
    <!-- 顶部快速切换栏 -->
    <div class="detail-topbar">
      <RouterLink to="/palette" class="btn btn-outline">← 返回色谱馆</RouterLink>
      <div class="switcher">
        <button
          type="button"
          class="mini-btn"
          :title="`上一色：${prevColor.name}`"
          @click="switchColor(prevColor.id)"
        >
          ← {{ prevColor.name }}
        </button>
        <CustomSelect
          :model-value="color.id"
          :options="colorSwitchOptions"
          aria-label="快速查阅颜料"
          min-width="220px"
          @change="switchColor"
        />
        <button
          type="button"
          class="mini-btn"
          :title="`下一色：${nextColor.name}`"
          @click="switchColor(nextColor.id)"
        >
          {{ nextColor.name }} →
        </button>
      </div>
    </div>

    <!-- 视觉展板头图 -->
    <section
      class="detail-banner"
      :class="lightBanner ? 'banner-light' : 'banner-dark'"
      :style="{ background: color.hex }"
    >
      <div class="banner-main">
        <div class="banner-meta">
          <span class="banner-pill">五正色 · {{ color.category }}</span>
          <span class="banner-pill">{{ color.source }}</span>
          <span class="banner-pill">{{ color.dynasty }}</span>
        </div>
        <h2 class="banner-name">{{ color.name }}</h2>
        <div class="banner-pinyin">{{ color.pinyin }}</div>
        <p class="banner-poem">“{{ color.poem }}”</p>
      </div>

      <div class="banner-side">
        <div class="value-chips">
          <button
            v-for="item in valueChips"
            :key="item.label"
            class="val-chip"
            @click="store.copyText(item.value, `已复制 ${item.label}: ${item.value}`)"
          >
            <span class="val-label">{{ item.label }}</span>
            <code>{{ item.value }}</code>
          </button>
        </div>

        <div class="banner-actions">
          <button type="button" class="btn banner-cta" data-keep-dock @click="store.applyTheme(color)">
            卷轴试色
          </button>
          <button
            type="button"
            class="btn banner-fav-btn"
            :class="{ 'is-saved': store.isFavorite(color.id) }"
            @click="store.toggleFavorite(color.id)"
          >
            {{ store.isFavorite(color.id) ? '★ 已在我的色单' : '☆ 收藏至我的色单' }}
          </button>
        </div>
      </div>
    </section>

    <!-- 化学档案表 + ECharts 光学图 -->
    <div class="two-col detail-grid">
      <article class="card">
        <h3 class="sub-heading">颜料化学与工艺档案</h3>
        <table class="chem-table">
          <tbody>
            <tr>
              <th>化学成分 / 分子式</th>
              <td>{{ color.chem }}</td>
            </tr>
            <tr>
              <th>颜料来源类别</th>
              <td>{{ color.source }}</td>
            </tr>
            <tr>
              <th>耐光稳定性评级</th>
              <td>
                <div class="meter-row">
                  <meter min="0" max="100" low="65" high="85" optimum="95" :value="color.lightfast"></meter>
                  <strong>{{ color.lightfast }} / 100</strong>
                </div>
              </td>
            </tr>
            <tr>
              <th>兴盛朝代</th>
              <td>{{ color.dynasty }}</td>
            </tr>
            <tr>
              <th>常见文物载体</th>
              <td>{{ color.carrier }}</td>
            </tr>
          </tbody>
        </table>
      </article>

      <article class="card">
        <OpticalChart :hex="color.hex" :name="color.name" />
      </article>
    </div>

    <!-- 古籍多列典故排版 -->
    <article class="card prose-card">
      <h3 class="sub-heading">古籍典故与文化溯源</h3>
      <div class="multi-col-prose">
        <p>
          <strong>【诗韵意象】</strong>“{{ color.poem }}”——在中华古典美学谱系中，「{{
            color.name
          }}」不仅是一种客观光学色值（{{ color.hex.toUpperCase() }}），更是古人观照自然天时、山河物候与器物造境的精神投射。
        </p>
        <p>
          <strong>【工艺与传承】</strong>{{ color.desc }} 该色主要归属于{{ color.source }}体系，其核心呈色机制源于「{{
            color.chem
          }}」，在历代「{{ color.carrier }}」等经典艺术载体中留下了跨越千年的东方审美印记。
        </p>
      </div>
    </article>

    <!-- 智能和谐配色推荐 & 个人研学笔记 -->
    <div class="two-col">
      <article class="card">
        <h3 class="sub-heading">和谐配色推荐</h3>
        <p class="hint-text">精选邻近雅韵、互补映衬与留白压阵的传统配色组合：</p>
        <div class="harmony-list">
          <div v-for="h in harmonies" :key="h.id" class="match-row">
            <div class="match-pair">
              <span class="match-dot" :style="{ background: h.hex }"></span>
              <div>
                <strong>{{ h.name }}</strong>
                <span class="harmony-tag">{{ h.relation }}</span>
                <div class="harmony-hex">{{ h.hex.toUpperCase() }} · {{ h.dynasty }}</div>
              </div>
            </div>
            <div class="harmony-actions">
              <button class="mini-btn" data-keep-dock @click="store.applyTheme(h)">试色</button>
              <button class="mini-btn" @click="switchColor(h.id)">档案</button>
            </div>
          </div>
        </div>
      </article>

      <article class="card note-card">
        <div>
          <div class="note-head-row">
            <h3 class="sub-heading" style="margin-bottom: 0">个人研学笔记</h3>
            <button
              type="button"
              class="mini-btn"
              :class="{ 'fav-active': showAllNotes }"
              @click="showAllNotes = !showAllNotes"
            >
              全部笔记 ({{ store.notedEntries.length }})
            </button>
          </div>
          <p class="hint-text" style="margin-top: 6px">记录你对「{{ color.name }}」的配色心得、古画赏析或设计灵感：</p>
        </div>

        <Transition name="panel-fade">
          <div v-if="showAllNotes" class="all-notes-box">
            <p v-if="!store.notedEntries.length" class="hint-text" style="margin: 0">
              尚未记录任何颜料笔记，在下方输入内容后点击「保存研学笔记」即可存入。
            </p>
            <div
              v-for="entry in store.notedEntries"
              :key="entry.id"
              class="note-index-row"
              :class="{ active: editingNoteId === entry.id || (!editingNoteId && entry.color.id === color.id) }"
            >
              <button
                type="button"
                class="note-index-main"
                title="点击继续编辑该条笔记"
                @click="openSavedNoteForEdit(entry)"
              >
                <span class="note-index-dot" :style="{ background: entry.color.hex }"></span>
                <strong>{{ entry.color.name }}</strong>
                <span class="note-index-excerpt">{{ entry.text }}</span>
                <span v-if="entry.createdAt" class="note-index-time">{{ entry.createdAt }}</span>
              </button>
              <button
                type="button"
                class="note-del-btn"
                :aria-label="`删除「${entry.color.name}」的该条笔记`"
                title="删除该条笔记"
                @click="handleRemoveNote(entry.id)"
              >
                ✕
              </button>
            </div>
          </div>
        </Transition>

        <textarea
          ref="noteAreaRef"
          v-model="noteInput"
          class="textarea-field note-area"
          rows="7"
          placeholder="例如：与茶白、松烟墨搭配做宋韵展览海报非常耐看..."
          @input="!editingNoteId && (noteStatus = '')"
        ></textarea>
        <div class="note-footer">
          <span class="hint-text" style="margin: 0">
            字符数：{{ noteInput.length }}<template v-if="noteStatus"> · {{ noteStatus }}</template>
          </span>
          <div class="note-footer-actions">
            <button
              v-if="editingNoteId"
              type="button"
              class="mini-btn"
              @click="cancelEditNote"
            >
              取消编辑
            </button>
            <button type="button" class="btn btn-primary" @click="handleSaveNote">
              {{ editingNoteId ? '更新研学笔记' : '保存研学笔记' }}
            </button>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.detail-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 18px;
}

.switcher {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--ink-secondary);
}

.detail-banner {
  border-radius: var(--radius);
  border: 1.5px solid var(--border-ink);
  box-shadow: var(--shadow-editorial);
  padding: 32px 28px;
  margin-bottom: 22px;
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: 24px;
  align-items: center;
  transition: background-color 0.35s ease, color 0.35s ease;
}

.banner-cta {
  background: #2c231e;
  color: #faf6f0;
  border-color: #2c231e;
  box-shadow: 2.5px 2.5px 0 rgba(44, 35, 30, 0.35);
}

.banner-cta:hover {
  background: #3f332c;
  transform: translate(-1px, -1px);
  box-shadow: 3.5px 3.5px 0 rgba(44, 35, 30, 0.42);
}

.banner-cta:active {
  transform: translate(1.5px, 1.5px);
  box-shadow: 1px 1px 0 rgba(44, 35, 30, 0.35);
}

.banner-dark .banner-cta {
  background: #faf6f0;
  color: #2c231e;
  border-color: #2c231e;
  box-shadow: 2.5px 2.5px 0 rgba(20, 16, 13, 0.45);
}

.banner-dark .banner-cta:hover {
  background: #ffffff;
}

.banner-fav-btn {
  background: rgba(250, 246, 240, 0.72);
  color: #2c231e;
  border: 1.5px solid #2c231e;
  backdrop-filter: blur(6px);
  transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease,
    transform 0.18s ease, box-shadow 0.18s ease;
}

.banner-fav-btn:hover {
  background: #2c231e;
  color: #faf6f0;
  border-color: #2c231e;
  transform: translate(-1px, -1px);
  box-shadow: 3px 3px 0 rgba(44, 35, 30, 0.3);
}

.banner-fav-btn:active {
  transform: translate(1px, 1px);
  box-shadow: 1px 1px 0 rgba(44, 35, 30, 0.28);
}

.banner-dark .banner-fav-btn {
  background: rgba(250, 246, 240, 0.18);
  color: #faf6f0;
  border-color: rgba(250, 246, 240, 0.78);
}

.banner-dark .banner-fav-btn.is-saved {
  background: rgba(250, 246, 240, 0.26);
  border-color: #faf6f0;
}

.banner-dark .banner-fav-btn:hover {
  background: #faf6f0;
  color: #2c231e;
  border-color: #faf6f0;
  box-shadow: 3px 3px 0 rgba(20, 16, 13, 0.36);
}

.banner-dark {
  color: #faf6f0;
}

.banner-light {
  color: #2c231e;
}

.banner-meta {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.banner-pill {
  font-size: 12px;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid currentColor;
  opacity: 0.88;
}

.banner-name {
  font-family: var(--font-serif);
  font-size: 46px;
  letter-spacing: 6px;
  line-height: 1.15;
}

.banner-pinyin {
  font-size: 15px;
  letter-spacing: 2px;
  opacity: 0.85;
  margin-bottom: 12px;
}

.banner-poem {
  font-family: var(--font-serif);
  font-size: 17px;
  opacity: 0.94;
}

.banner-side {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.value-chips {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.val-chip {
  text-align: left;
  padding: 9px 12px;
  border-radius: var(--radius);
  border: 1px solid rgba(58, 47, 40, 0.25);
  background: rgba(248, 244, 236, 0.9);
  color: #332923;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 2px;
  transition: transform 0.16s ease;
}

.val-chip:hover {
  transform: translateY(-2px);
}

.val-label {
  font-size: 10px;
  font-weight: 700;
  color: var(--ink-muted);
}

.val-chip code {
  font-family: Consolas, monospace;
  font-size: 12px;
}

.banner-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.detail-grid {
  margin-bottom: 22px;
}

.sub-heading {
  font-family: var(--font-serif);
  font-size: 19px;
  margin-bottom: 12px;
  letter-spacing: 1px;
}

.chem-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.chem-table th,
.chem-table td {
  padding: 10px 8px;
  border-bottom: 1px dashed var(--border-soft);
  text-align: left;
  vertical-align: middle;
}

.chem-table th {
  width: 34%;
  color: var(--ink-muted);
  font-weight: 500;
}

.meter-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.meter-row meter {
  flex: 1;
  height: 16px;
}

.prose-card {
  margin-bottom: 22px;
}

.multi-col-prose {
  column-count: 2;
  column-gap: 32px;
  column-rule: 1px dashed var(--border-soft);
  font-family: var(--font-serif);
  font-size: 15px;
  line-height: 1.9;
  color: var(--ink-secondary);
}

.multi-col-prose p {
  margin-bottom: 12px;
  break-inside: avoid;
}

.hint-text {
  font-size: 12px;
  color: var(--ink-muted);
  margin-bottom: 12px;
}

.harmony-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.harmony-tag {
  font-size: 11px;
  padding: 1px 7px;
  border-radius: 999px;
  margin-left: 6px;
  background: rgba(156, 75, 65, 0.12);
  color: #8b3f36;
}

.harmony-hex {
  font-size: 11px;
  color: var(--ink-muted);
  font-family: Consolas, monospace;
}

.harmony-actions {
  display: flex;
  gap: 6px;
}

.note-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
}

.note-head-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.all-notes-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 150px;
  overflow-y: auto;
  padding: 10px;
  border-radius: var(--radius);
  background: var(--bg-paper);
  border: 1px dashed var(--border-ink);
}

.note-index-row {
  display: flex;
  align-items: center;
  gap: 6px;
  border-radius: 5px;
  border: 1px solid var(--border-soft);
  background: var(--bg-silk);
  padding: 2px 4px 2px 0;
  transition: border-color 0.16s ease;
}

.note-index-row:hover,
.note-index-row.active {
  border-color: var(--seal-red);
}

.note-index-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  text-align: left;
  padding: 5px 8px;
  border: none;
  background: transparent;
  color: var(--ink-primary);
  font-size: 12px;
  cursor: pointer;
}

.note-index-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 1px solid rgba(58, 47, 40, 0.35);
  flex-shrink: 0;
}

.note-index-main strong {
  font-family: var(--font-serif);
  flex-shrink: 0;
}

.note-index-excerpt {
  flex: 1;
  color: var(--ink-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.note-index-time {
  font-family: Consolas, monospace;
  font-size: 10.5px;
  color: var(--ink-muted);
  flex-shrink: 0;
}

.note-del-btn {
  width: 22px;
  height: 22px;
  border-radius: 4px;
  border: none;
  background: transparent;
  color: var(--ink-muted);
  font-size: 11px;
  cursor: pointer;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.note-del-btn:hover,
.note-del-btn:focus-visible {
  background: rgba(156, 75, 65, 0.14);
  color: var(--seal-red);
}

.note-area {
  width: 100%;
  resize: none;
  line-height: 1.6;
}

.note-area:focus,
.note-area:focus-visible {
  outline: none;
  border-color: var(--border-soft);
  background-color: var(--bg-silk);
}

.note-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.note-footer-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

@media (max-width: 900px) {
  .detail-banner {
    grid-template-columns: 1fr;
  }
  .multi-col-prose {
    column-count: 1;
  }
}

@media (max-width: 560px) {
  .value-chips {
    grid-template-columns: 1fr;
  }
  .banner-name {
    font-size: 36px;
  }
}
</style>
