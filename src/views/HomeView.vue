<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { COLORS, getColorById } from '@/data/colors'
import { FIVE_PRIMARY, SOLAR_TERMS } from '@/data/museumData'
import { isLightColor } from '@/utils/colorMath'
import { useThemeStore } from '@/stores/themeStore'
import ArtifactStage3D from '@/components/ArtifactStage3D.vue'

const router = useRouter()
const store = useThemeStore()

const today = new Date()
const dailyColor = computed(() => {
  const idx = (today.getFullYear() + today.getMonth() * 31 + today.getDate()) % COLORS.length
  return COLORS[idx]
})
const todayLabel = `${today.getMonth() + 1}月${today.getDate()}日`

const activeSeason = ref('春')
const seasons = [
  { key: '春', label: '春 · 生发' },
  { key: '夏', label: '夏 · 繁茂' },
  { key: '秋', label: '秋 · 澄明' },
  { key: '冬', label: '冬 · 藏韵' }
]

const currentTerms = computed(() => SOLAR_TERMS[activeSeason.value] || [])

function jumpCategory(cat) {
  router.push({ name: 'palette', query: { category: cat } })
}
</script>

<template>
  <div class="page-container">
    <!-- 首屏 Hero + 3D 器物展台 -->
    <section class="hero">
      <article class="hero-left card">
        <div>
          <span class="tag-pill">中国传统色数字博物馆</span>
          <h2 class="hero-title">一色一世界，<br />于绘境间重见千年山河</h2>
          <p class="hero-desc">
            品鉴器物釉色、漫游传统色谱、从山河画境中探寻千年东方正色。
          </p>

          <!-- 每日一色 -->
          <div class="daily-mini">
            <div class="daily-swatch" :style="{ background: dailyColor.hex }"></div>
            <div class="daily-body">
              <div class="daily-meta">今日推荐一色 · {{ todayLabel }} · {{ dailyColor.dynasty }}</div>
              <div class="daily-name">
                <strong>{{ dailyColor.name }}</strong>
                <span>“{{ dailyColor.poem }}”</span>
              </div>
            </div>
            <div class="daily-btns">
              <button class="mini-btn" @click="store.applyTheme(dailyColor, false, false)">试色</button>
              <button
                class="mini-btn"
                :class="{ 'fav-active': store.isFavorite(dailyColor.id) }"
                @click="store.toggleFavorite(dailyColor.id)"
              >
                {{ store.isFavorite(dailyColor.id) ? '已藏' : '收藏' }}
              </button>
              <RouterLink :to="`/color/${dailyColor.id}`" class="mini-btn">档案</RouterLink>
            </div>
          </div>
        </div>

        <div class="hero-actions">
          <RouterLink to="/palette" class="btn btn-primary">传统色谱</RouterLink>
          <RouterLink to="/lab" class="btn btn-outline">以图寻中国色</RouterLink>
          <RouterLink to="/museum" class="btn btn-outline">寻色展厅</RouterLink>
          <RouterLink to="/explore" class="btn btn-outline">听诗辨色</RouterLink>
        </div>
      </article>

      <ArtifactStage3D />
    </section>

    <!-- 五正色 3D 立体展架 -->
    <section class="home-section">
      <h2 class="section-title">中国传统五正色</h2>
      <p class="section-sub">以“青、赤、黄、白、黑”五行正色为纲，点击任一正色系直达 45 色传统色谱馆对应分类。</p>
      <div class="five-grid">
        <button
          v-for="item in FIVE_PRIMARY"
          :key="item.category"
          type="button"
          class="five-card card"
          @click="jumpCategory(item.category)"
        >
          <div class="five-orb" :style="{ background: item.hex }"></div>
          <h3>{{ item.title }}</h3>
          <p>{{ item.samples }}</p>
        </button>
      </div>
    </section>

    <!-- 二十四节气 · 四季色历 -->
    <section class="home-section">
      <div class="season-header">
        <div>
          <h2 class="section-title">二十四节气 · 四季色历</h2>
          <p class="section-sub" style="margin-bottom: 0">
            按四时物候匹配专属三联传统色盘，点击任意节气色块立即同步全站釉色与 3D 器物。
          </p>
        </div>
        <div class="season-tabs">
          <button
            v-for="s in seasons"
            :key="s.key"
            class="chip"
            :class="{ active: activeSeason === s.key }"
            @click="activeSeason = s.key"
          >
            {{ s.label }}
          </button>
        </div>
      </div>

      <Transition name="panel-fade" mode="out-in">
        <div :key="activeSeason" class="season-grid">
          <article v-for="term in currentTerms" :key="term.name" class="term-card card">
            <div>
              <div class="term-head">
                <strong>{{ term.name }}</strong>
                <span>{{ term.dateRange }}</span>
              </div>
              <p class="term-poem">“{{ term.poem }}”</p>
              <p class="term-desc">{{ term.desc }}</p>
            </div>
            <div>
              <div class="term-swatches">
                <button
                  v-for="cid in term.colorIds"
                  :key="cid"
                  class="term-dot"
                  :class="isLightColor(getColorById(cid).hex, 0.36) ? 'is-light' : 'is-dark'"
                  :style="{ background: getColorById(cid).hex }"
                  :title="`${getColorById(cid).name} ${getColorById(cid).hex.toUpperCase()}（点击同步 3D 器物与全站釉色）`"
                  @click="store.applyTheme(cid, false, false)"
                >
                  {{ getColorById(cid).name }}
                </button>
              </div>
              <div class="term-foot">
                <button
                  type="button"
                  class="term-link-btn"
                  @click="store.addFavoritesBatch(term.colorIds, `已将「${term.name}」三联节气色收入我的色单`)"
                >
                  ＋ 整组入单
                </button>
                <RouterLink :to="`/color/${term.colorIds[0]}`" class="term-link-btn">
                  {{ getColorById(term.colorIds[0]).name }}档案 →
                </RouterLink>
              </div>
            </div>
          </article>
        </div>
      </Transition>
    </section>
  </div>
</template>

<style scoped>
.hero {
  display: grid;
  grid-template-columns: 1.02fr 1.18fr;
  gap: 22px;
  margin-bottom: 42px;
}

.hero-left {
  padding: 30px 28px;
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 18px;
}

.hero-left::after {
  content: "绘境";
  position: absolute;
  right: 18px;
  top: 18px;
  writing-mode: vertical-rl;
  font-family: var(--font-serif);
  font-size: 58px;
  letter-spacing: 12px;
  color: rgba(var(--theme-rgb), 0.085);
  pointer-events: none;
}

.hero-title {
  font-family: var(--font-serif);
  font-size: 34px;
  line-height: 1.3;
  letter-spacing: 2px;
  margin: 12px 0;
}

.hero-desc {
  color: var(--ink-secondary);
  font-size: 14px;
  margin-bottom: 18px;
}

.daily-mini {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--radius);
  background: var(--bg-paper);
  border: 1px solid var(--border-soft);
}

.daily-swatch {
  width: 46px;
  height: 46px;
  border-radius: 6px;
  border: 1.5px solid var(--border-ink);
  flex-shrink: 0;
}

.daily-body {
  flex: 1;
  min-width: 0;
}

.daily-meta {
  font-size: 11px;
  color: var(--ink-muted);
}

.daily-name {
  font-family: var(--font-serif);
  font-size: 15px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: baseline;
}

.daily-name span {
  font-size: 12px;
  color: var(--ink-secondary);
}

.daily-btns {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.hero-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.home-section {
  margin-bottom: 42px;
}

.five-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 14px;
  perspective: 1000px;
}

.five-card {
  padding: 20px 14px;
  cursor: pointer;
  text-align: center;
  color: inherit;
  width: 100%;
  transition: transform 0.3s ease, box-shadow 0.3s ease, border-color 0.3s ease;
}

.five-card:hover {
  transform: translateY(-7px) rotateX(6deg) rotateY(-4deg);
  border-color: var(--seal-red);
  box-shadow: 5px 8px 0 rgba(58, 47, 40, 0.16);
}

.five-card:active {
  transform: translateY(-2px) scale(0.98);
}

.five-orb {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  margin: 0 auto 10px;
  border: 1.5px solid var(--border-ink);
  box-shadow: inset -4px -5px 10px rgba(0, 0, 0, 0.22), inset 4px 4px 8px rgba(255, 255, 255, 0.42);
}

.five-card h3 {
  font-family: var(--font-serif);
  font-size: 18px;
  margin-bottom: 4px;
}

.five-card p {
  font-size: 12px;
  color: var(--ink-muted);
}

.season-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}

.season-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.season-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.term-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
}

.term-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 6px;
}

.term-head strong {
  font-family: var(--font-serif);
  font-size: 21px;
}

.term-head span {
  font-size: 12px;
  color: var(--ink-muted);
}

.term-poem {
  font-family: var(--font-serif);
  font-size: 14px;
  color: var(--ink-primary);
  margin-bottom: 6px;
}

.term-desc {
  font-size: 12px;
  color: var(--ink-secondary);
}

.term-swatches {
  display: flex;
  gap: 8px;
}

.term-dot {
  flex: 1;
  height: 36px;
  border-radius: 5px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.5px;
  border: 1.5px solid rgba(58, 47, 40, 0.32);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.term-dot.is-light {
  color: #2c231e;
}

.term-dot.is-dark {
  color: #faf6f0;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
}

.term-dot:hover {
  transform: translateY(-2px);
  box-shadow: 2px 3px 0 rgba(58, 47, 40, 0.2);
}

.term-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 9px;
  padding-top: 7px;
  border-top: 1px dashed var(--border-soft);
}

.term-link-btn {
  border: none;
  background: transparent;
  padding: 0;
  font-size: 11.5px;
  color: var(--ink-secondary);
  cursor: pointer;
  transition: color 0.16s ease;
}

.term-link-btn:hover {
  color: var(--seal-red);
}

@media (max-width: 960px) {
  .hero,
  .season-grid {
    grid-template-columns: 1fr;
  }
  .five-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 600px) {
  .hero-left::after {
    opacity: 0.35;
    font-size: 40px;
  }
  .hero-title {
    font-size: 26px;
  }
  .daily-mini {
    flex-wrap: wrap;
    align-items: flex-start;
  }
  .daily-body {
    flex: 1 1 180px;
  }
  .daily-btns {
    width: 100%;
    flex-direction: row;
    gap: 6px;
    padding-top: 8px;
    border-top: 1px dashed var(--border-soft);
  }
  .daily-btns .mini-btn {
    flex: 1;
  }
}
</style>
