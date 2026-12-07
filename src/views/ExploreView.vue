<script setup>
import { ref, computed, nextTick, onBeforeUnmount } from 'vue'
import { COLORS, getColorById } from '@/data/colors'
import { QUIZ_BANK } from '@/data/museumData'
import { useThemeStore } from '@/stores/themeStore'

const store = useThemeStore()
const nextBtnRef = ref(null)
const rankInputRef = ref(null)
const confirmResetRank = ref(false)
let resetRankTimer = null
let pendingPanelFocus = false

function shuffleList(arr) {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

const ROUND_SIZE = 5

function pickRoundQuestions(count = ROUND_SIZE) {
  return shuffleList(QUIZ_BANK)
    .slice(0, count)
    .map((q) => ({ ...q, opts: shuffleList(q.opts) }))
}

const questions = ref(pickRoundQuestions())
const currentIdx = ref(0)
const score = ref(0)
const streak = ref(0)
const bestStreak = ref(0)
const selectedOpt = ref(null)
const wrongRecords = ref([]) // { question, chosenId, answerColor }
const quizFinished = ref(false)
const startTime = ref(null)
const elapsedSec = ref(0)
const playerName = ref('')
const rankSubmitted = ref(false)
const lastSubmittedRecord = ref(null)

// 诗画寻色笺（按五正色品读历代咏色名句，每卷 6 笺保持 3×2 工整排布）
const poemCategories = ['全部', '青', '赤', '黄', '白', '黑']
const poemCategory = ref('全部')
const poemPage = ref(0)
const POEM_PAGE_SIZE = 6

const filteredPoemColors = computed(() =>
  poemCategory.value === '全部'
    ? COLORS
    : COLORS.filter((c) => c.category === poemCategory.value)
)

const poemTotalPages = computed(() =>
  Math.max(1, Math.ceil(filteredPoemColors.value.length / POEM_PAGE_SIZE))
)

const visiblePoemColors = computed(() => {
  const list = filteredPoemColors.value
  if (list.length <= POEM_PAGE_SIZE) return list
  const start = (poemPage.value % poemTotalPages.value) * POEM_PAGE_SIZE
  const slice = list.slice(start, start + POEM_PAGE_SIZE)
  if (slice.length < POEM_PAGE_SIZE) {
    return [...slice, ...list.slice(0, POEM_PAGE_SIZE - slice.length)]
  }
  return slice
})

function selectPoemCategory(cat) {
  poemCategory.value = cat
  poemPage.value = 0
}

function nextPoemBatch() {
  poemPage.value = (poemPage.value + 1) % poemTotalPages.value
}

const currentQuestion = computed(() => questions.value[currentIdx.value])
const currentAnswerColor = computed(() =>
  currentQuestion.value ? getColorById(currentQuestion.value.answer) : null
)

const finalRank = computed(() => {
  const rate = score.value / questions.value.length
  if (rate >= 0.9) return '丹青宗师'
  if (rate >= 0.6) return '寻色雅士'
  return '辨色学徒'
})

function focusIntoView(el) {
  if (!el) return
  el.focus({ preventScroll: true })
  const rect = el.getBoundingClientRect()
  const headerHeight = document.querySelector('.site-header')?.getBoundingClientRect().height || 72
  const topSafe = headerHeight + 16
  const bottomSafe = 24
  if (rect.top < topSafe || rect.bottom > window.innerHeight - bottomSafe) {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    el.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: reducedMotion ? 'auto' : 'smooth'
    })
  }
}

async function answerOption(id) {
  if (selectedOpt.value !== null || quizFinished.value) return
  if (startTime.value === null) {
    startTime.value = Date.now()
  }
  selectedOpt.value = id
  const q = currentQuestion.value
  const ansColor = getColorById(q.answer)
  if (id === q.answer) {
    score.value += 1
    streak.value += 1
    if (streak.value > bestStreak.value) bestStreak.value = streak.value
    store.showToast(`回答正确！连击 ×${streak.value}`)
  } else {
    streak.value = 0
    wrongRecords.value.push({
      prompt: q.prompt,
      explain: q.explain,
      chosenColor: getColorById(id),
      answerColor: ansColor
    })
    store.showToast(`答错了，正确答案是「${ansColor.name}」`)
  }
  // 选项变为禁用态后立刻将焦点移至「下一题 / 查看段位称号」；仅按钮不在视野内时才平滑滚入
  await nextTick()
  focusIntoView(nextBtnRef.value)
}

function nextQuestion() {
  pendingPanelFocus = true
  if (currentIdx.value + 1 >= questions.value.length) {
    quizFinished.value = true
    const base = startTime.value || Date.now()
    elapsedSec.value = Math.max(1, Number(((Date.now() - base) / 1000).toFixed(1)))
  } else {
    currentIdx.value += 1
    selectedOpt.value = null
  }
}

function onQuizPanelEnter(el) {
  if (!pendingPanelFocus) return
  pendingPanelFocus = false
  nextTick(() => {
    const selector = quizFinished.value ? '.rank-form input' : '.quiz-opt:not(:disabled)'
    focusIntoView(el?.querySelector?.(selector))
  })
}

function handleResetLeaderboard() {
  if (!confirmResetRank.value) {
    confirmResetRank.value = true
    if (resetRankTimer) clearTimeout(resetRankTimer)
    resetRankTimer = setTimeout(() => {
      confirmResetRank.value = false
      resetRankTimer = null
    }, 3500)
    return
  }
  if (resetRankTimer) clearTimeout(resetRankTimer)
  resetRankTimer = null
  confirmResetRank.value = false
  store.resetLeaderboard()
}

onBeforeUnmount(() => {
  if (resetRankTimer) clearTimeout(resetRankTimer)
})

function restartQuiz(focusFirstOption = false, keepHighlight = false) {
  if (focusFirstOption) pendingPanelFocus = true
  questions.value = pickRoundQuestions()
  currentIdx.value = 0
  score.value = 0
  streak.value = 0
  bestStreak.value = 0
  selectedOpt.value = null
  wrongRecords.value = []
  quizFinished.value = false
  startTime.value = null
  rankSubmitted.value = false
  if (!keepHighlight) {
    lastSubmittedRecord.value = null
  }
  playerName.value = ''
}

function submitRank() {
  if (rankSubmitted.value || !quizFinished.value) return
  rankSubmitted.value = true
  const rawName = (rankInputRef.value?.value ?? playerName.value ?? '').trim()
  const name = rawName || '绘境雅客'
  const total = questions.value.length
  const rec = {
    name,
    score: score.value,
    total,
    time: elapsedSec.value,
    rank: finalRank.value
  }
  const result = store.addLeaderboardRecord(rec) || {}
  const savedEntry = result.entry || rec
  const entered = result.entered !== false
  const rankPosition = result.rankPosition || ''
  lastSubmittedRecord.value = savedEntry
  store.showToast(
    entered
      ? `恭喜「${name}」以 ${rec.score}/${total}（${rec.time}s）登榜${rankPosition ? `第 ${rankPosition} 名` : ''}！`
      : `已记录「${name}」本次成绩 ${rec.score}/${total}（当前前 15 名竞争激烈）`
  )
  // 提交后自动开启新一轮并平滑回到答题界面，右侧保留高亮刚登榜记录
  restartQuiz(true, true)
}
</script>

<template>
  <div class="page-container">
    <div class="explore-top-bar">
      <div>
        <h2 class="section-title">听诗辨色 · 东方雅集挑战</h2>
        <p class="section-sub" style="margin-bottom: 0">
          收录 {{ QUIZ_BANK.length }} 道诗词典故、矿物化学与历代器物题库，每轮随机抽取 5 题，边辨色边试色溯源。
        </p>
      </div>
    </div>

    <div class="quiz-layout">
      <section class="card quiz-card">
        <div class="quiz-head">
          <div>
            <h3>经典 5 题闯关</h3>
            <p class="hint" style="margin-bottom: 0">涵盖古诗词意境、矿物化学成分、染织工艺与历代名器</p>
          </div>
          <div class="quiz-stats">
            <span class="tag-pill">得分：{{ score }} / {{ questions.length }}</span>
            <span class="tag-pill">连击：{{ streak }}</span>
          </div>
        </div>

        <div
          class="quiz-progress-track"
          role="progressbar"
          :aria-valuenow="quizFinished ? questions.length : currentIdx + 1"
          aria-valuemin="0"
          :aria-valuemax="questions.length"
        >
          <div
            class="quiz-progress-fill"
            :style="{ width: `${((quizFinished ? questions.length : currentIdx + 1) / questions.length) * 100}%` }"
          ></div>
        </div>

        <!-- 答题中 / 结算过渡 -->
        <Transition name="panel-fade" mode="out-in" @enter="onQuizPanelEnter">
          <div v-if="!quizFinished && currentQuestion" :key="`q-${currentIdx}`" class="quiz-body">
            <div class="q-index">第 {{ currentIdx + 1 }} / {{ questions.length }} 题</div>
            <p class="q-prompt">{{ currentQuestion.prompt }}</p>

            <div class="quiz-options">
              <button
                v-for="optId in currentQuestion.opts"
                :key="optId"
                type="button"
                class="quiz-opt"
                :class="{
                  correct: selectedOpt !== null && optId === currentQuestion.answer,
                  wrong: selectedOpt === optId && selectedOpt !== currentQuestion.answer
                }"
                :disabled="selectedOpt !== null"
                @click="answerOption(optId)"
              >
                <span class="match-dot" :style="{ background: getColorById(optId).hex }"></span>
                <div style="text-align: left">
                  <strong style="font-family: var(--font-serif)">{{ getColorById(optId).name }}</strong>
                  <div class="opt-hex">{{ getColorById(optId).hex.toUpperCase() }}</div>
                </div>
              </button>
            </div>

            <div v-if="selectedOpt === null" class="quiz-idle-tip">
              <span>选择色卡后即时揭晓诗句典故与化学溯源；支持键盘 Tab 选色、Enter 确认与切题。</span>
              <span class="quiz-idle-meta">题库 {{ QUIZ_BANK.length }} 题 · 最高连击 ×{{ bestStreak }}</span>
            </div>

            <Transition name="panel-fade">
              <div v-if="selectedOpt !== null && currentAnswerColor" class="explain-box">
                <div class="explain-copy">
                  <p><strong>解析：</strong>{{ currentQuestion.explain }}</p>
                  <div class="explain-links">
                    <button
                      type="button"
                      class="mini-btn"
                      data-keep-dock
                      @click="store.applyTheme(currentAnswerColor)"
                    >
                      试色「{{ currentAnswerColor.name }}」
                    </button>
                    <button
                      type="button"
                      class="mini-btn"
                      :class="{ 'fav-active': store.isFavorite(currentAnswerColor.id) }"
                      @click="store.toggleFavorite(currentAnswerColor.id)"
                    >
                      {{ store.isFavorite(currentAnswerColor.id) ? '已藏' : '收藏' }}
                    </button>
                    <RouterLink
                      :to="`/color/${currentAnswerColor.id}`"
                      class="mini-btn"
                    >
                      颜料档案 →
                    </RouterLink>
                  </div>
                </div>
                <button ref="nextBtnRef" type="button" class="btn btn-primary" @click="nextQuestion">
                  {{ currentIdx + 1 >= questions.length ? '查看段位称号' : '下一题 →' }}
                </button>
              </div>
            </Transition>
          </div>

          <!-- 结算与错题复盘 -->
          <div v-else key="result" class="quiz-result">
            <div class="hint" style="margin-bottom: 4px">
              闯关完成 · 用时 {{ elapsedSec }} 秒 · 最高连击 {{ bestStreak }} · 荣获段位
            </div>
            <div class="rank-title">【{{ finalRank }}】</div>
            <p class="hint">共答对 {{ score }} / {{ questions.length }} 题，留下雅号记录到右侧丹青段位榜：</p>
            <form class="rank-form" @submit.prevent="submitRank">
              <input
                ref="rankInputRef"
                v-model="playerName"
                type="text"
                class="input-field"
                maxlength="10"
                placeholder="输入你的姓名或雅号..."
                :disabled="rankSubmitted || !quizFinished"
              />
              <button type="submit" class="btn btn-primary" :disabled="rankSubmitted || !quizFinished">
                {{ rankSubmitted ? '已成功登榜 ✓' : '提交登榜' }}
              </button>
              <button type="button" class="btn btn-outline" @click="restartQuiz(true)">再来一轮</button>
            </form>

            <!-- 错题传统色复盘 -->
            <div v-if="wrongRecords.length" class="wrong-review">
              <h4>本轮错题颜料回顾（{{ wrongRecords.length }} 题）</h4>
              <div class="wrong-list">
                <div v-for="(item, idx) in wrongRecords" :key="idx" class="wrong-item">
                  <div class="wrong-head">
                    <span class="match-dot" :style="{ background: item.answerColor.hex }"></span>
                    <div>
                      <strong>正解：{{ item.answerColor.name }}</strong>
                      <span class="wrong-chosen">（误选：{{ item.chosenColor.name }}）</span>
                    </div>
                    <div class="wrong-acts">
                      <button
                        type="button"
                        class="mini-btn"
                        data-keep-dock
                        @click="store.applyTheme(item.answerColor)"
                      >
                        试色
                      </button>
                      <RouterLink
                        :to="`/color/${item.answerColor.id}`"
                        class="mini-btn"
                      >
                        档案 →
                      </RouterLink>
                    </div>
                  </div>
                  <p class="wrong-explain">{{ item.explain }}</p>
                </div>
              </div>
            </div>
          </div>
        </Transition>
      </section>

      <aside class="card leaderboard-card">
        <div class="lb-head">
          <div>
            <h3>丹青辨色段位榜</h3>
            <p class="hint" style="margin-bottom: 0">按正确率、得分与用时排序（本地记录）。</p>
          </div>
          <button
            type="button"
            class="mini-btn reset-rank-btn"
            :class="{ 'is-confirming': confirmResetRank }"
            title="点击两次确认重置本地段位榜"
            @click="handleResetLeaderboard"
          >
            {{ confirmResetRank ? '确认重置？' : '重置' }}
          </button>
        </div>

        <div class="rank-list">
          <div
            v-for="(item, i) in store.quizLeaderboard"
            :key="`${item.name}-${item.score}-${item.time}-${i}`"
            class="match-row"
            :class="{
              'rank-highlight':
                lastSubmittedRecord &&
                item.name === lastSubmittedRecord.name &&
                item.score === lastSubmittedRecord.score &&
                item.time === lastSubmittedRecord.time
            }"
          >
            <div class="match-pair">
              <span class="rank-num">{{ i + 1 }}</span>
              <div>
                <strong>{{ item.name }}</strong>
                <div class="opt-hex">{{ item.rank }} · {{ item.time }}s</div>
              </div>
            </div>
            <strong style="color: var(--seal-red)">{{ item.score }} / {{ item.total || 5 }}</strong>
          </div>
        </div>
      </aside>
    </div>

    <!-- 诗画寻色笺：历代咏色名句图鉴 -->
    <section class="poetry-section" aria-labelledby="poetry-anthology-title">
      <div class="poetry-head">
        <div>
          <h3 id="poetry-anthology-title" class="section-title">诗画寻色笺 · 历代咏色名句</h3>
          <p class="section-sub" style="margin-bottom: 0">
            以诗入色，按五正色品读历代典籍与诗词中的中国传统色；点选诗笺即可试色、收入色单或查阅颜料档案。
          </p>
        </div>
        <div class="poetry-controls">
          <div class="poetry-tabs" role="group" aria-label="按五正色筛选诗笺">
            <button
              v-for="cat in poemCategories"
              :key="cat"
              type="button"
              class="chip"
              :class="{ active: poemCategory === cat }"
              @click="selectPoemCategory(cat)"
            >
              {{ cat }}
            </button>
          </div>
          <button
            v-if="poemTotalPages > 1"
            type="button"
            class="btn btn-outline poetry-batch-btn"
            @click="nextPoemBatch"
          >
            换一批（{{ (poemPage % poemTotalPages) + 1 }} / {{ poemTotalPages }}）
          </button>
          <span v-else class="poetry-count-tag">本系共 {{ filteredPoemColors.length }} 笺</span>
        </div>
      </div>

      <div class="poetry-grid">
        <article
          v-for="c in visiblePoemColors"
          :key="`${poemCategory}-${poemPage}-${c.id}`"
          class="poem-slip card"
          :style="{ '--slip-hex': c.hex }"
        >
          <div class="poem-slip-head">
            <div class="poem-slip-title">
              <span class="poem-swatch-dot" :style="{ background: c.hex }"></span>
              <RouterLink :to="`/color/${c.id}`" class="poem-color-link">
                {{ c.name }}
              </RouterLink>
              <span class="poem-hex">{{ c.hex.toUpperCase() }}</span>
            </div>
            <span class="poem-dynasty">{{ c.dynasty }}</span>
          </div>

          <blockquote class="poem-quote">“{{ c.poem }}”</blockquote>

          <div class="poem-meta">
            <span>{{ c.source }} · {{ c.carrier }}</span>
          </div>

          <div class="poem-actions">
            <button
              type="button"
              class="mini-btn"
              data-keep-dock
              @click="store.applyTheme(c)"
            >
              试色
            </button>
            <button
              type="button"
              class="mini-btn"
              :class="{ 'fav-active': store.isFavorite(c.id) }"
              @click="store.toggleFavorite(c.id)"
            >
              {{ store.isFavorite(c.id) ? '已藏' : '收藏' }}
            </button>
            <RouterLink :to="`/color/${c.id}`" class="mini-btn">
              颜料档案 →
            </RouterLink>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.explore-top-bar {
  margin-bottom: 18px;
}

.quiz-layout {
  display: grid;
  grid-template-columns: 1.45fr 0.85fr;
  gap: 20px;
  align-items: stretch;
}

.quiz-card {
  display: flex;
  flex-direction: column;
}

.quiz-body {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.quiz-idle-tip {
  margin-top: auto;
  padding: 12px 14px;
  border-radius: var(--radius);
  background: var(--bg-paper);
  border: 1px dashed var(--border-soft);
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  color: var(--ink-muted);
}

.quiz-idle-meta {
  font-family: Consolas, monospace;
  font-size: 11.5px;
  color: var(--ink-secondary);
}

.quiz-card h3,
.leaderboard-card h3 {
  font-family: var(--font-serif);
  font-size: 19px;
  margin-bottom: 4px;
}

.hint {
  font-size: 12px;
  color: var(--ink-muted);
  margin-bottom: 12px;
}

.quiz-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}

.quiz-stats {
  display: flex;
  gap: 8px;
}

.quiz-progress-track {
  width: 100%;
  height: 7px;
  border-radius: 999px;
  background: rgba(58, 47, 40, 0.12);
  overflow: hidden;
  margin-bottom: 16px;
}

.quiz-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--seal-red);
  transition: width 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

.q-index {
  font-size: 12px;
  color: var(--ink-muted);
  margin-bottom: 6px;
}

.q-prompt {
  font-family: var(--font-serif);
  font-size: 18.5px;
  line-height: 1.7;
  margin-bottom: 18px;
}

.quiz-options {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}

.quiz-opt {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 14px 16px;
  border-radius: var(--radius);
  border: 1.5px solid var(--border-soft);
  background: var(--bg-paper);
  cursor: pointer;
  color: var(--ink-primary);
  transition: all 0.18s ease;
}

.quiz-opt:hover:not(:disabled) {
  border-color: var(--border-ink);
  transform: translateY(-2px);
}

.quiz-opt.correct {
  border-color: #2f7a5a;
  background: rgba(61, 142, 107, 0.16);
  animation: optPop 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.quiz-opt.wrong {
  border-color: #b52b27;
  background: rgba(192, 44, 56, 0.14);
  animation: optShake 0.32s ease;
}

@keyframes optPop {
  0% { transform: scale(0.97); }
  55% { transform: scale(1.02); }
  100% { transform: scale(1); }
}

@keyframes optShake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-5px); }
  60% { transform: translateX(4px); }
  85% { transform: translateX(-2px); }
}

.opt-hex {
  font-size: 11px;
  color: var(--ink-muted);
  font-family: Consolas, monospace;
}

.explain-box {
  margin-top: auto;
  padding: 13px 15px;
  border-radius: var(--radius);
  background: var(--bg-paper);
  border: 1px dashed var(--border-ink);
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 13px;
}

.explain-copy {
  flex: 1;
  min-width: 220px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.explain-links {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.quiz-result {
  text-align: center;
  padding: 16px 8px;
}

.rank-title {
  font-family: var(--font-serif);
  font-size: 34px;
  color: var(--seal-red);
  margin: 8px 0;
}

.rank-form {
  display: flex;
  gap: 8px;
  justify-content: center;
  flex-wrap: wrap;
}

.wrong-review {
  margin-top: 22px;
  padding-top: 16px;
  border-top: 1px dashed var(--border-soft);
  text-align: left;
}

.wrong-review h4 {
  font-family: var(--font-serif);
  font-size: 16px;
  margin-bottom: 10px;
}

.wrong-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 230px;
  overflow-y: auto;
  padding-right: 4px;
  scrollbar-width: thin;
  scrollbar-color: #c7b9a6 transparent;
}

.wrong-item {
  padding: 10px 12px;
  border-radius: var(--radius);
  background: var(--bg-paper);
  border: 1px solid var(--border-soft);
}

.wrong-head {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
  margin-bottom: 5px;
}

.wrong-head strong {
  font-family: var(--font-serif);
  font-size: 14px;
}

.wrong-chosen {
  font-size: 11.5px;
  color: var(--ink-muted);
}

.wrong-acts {
  margin-left: auto;
  display: flex;
  gap: 5px;
}

.wrong-explain {
  font-size: 12px;
  color: var(--ink-secondary);
}

.lb-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 12px;
}

.reset-rank-btn.is-confirming {
  border-color: var(--seal-red);
  background: var(--seal-red);
  color: #faf6f0;
  font-weight: 600;
}

.rank-highlight {
  border-color: var(--seal-red);
  background: rgba(156, 75, 65, 0.09);
}

.rank-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  max-height: 292px;
  overflow-y: auto;
  padding-right: 4px;
  scrollbar-width: thin;
  scrollbar-color: #c7b9a6 transparent;
}

.rank-list::-webkit-scrollbar,
.wrong-list::-webkit-scrollbar {
  width: 5px;
}

.rank-list::-webkit-scrollbar-thumb,
.wrong-list::-webkit-scrollbar-thumb {
  background: #c7b9a6;
  border-radius: 999px;
}

.rank-list .match-row {
  padding: 8px 11px;
}

.rank-num {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--bg-subtle);
  border: 1px solid var(--border-ink);
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 700;
}

.quiz-opt,
.explain-box .btn-primary,
.rank-form input {
  scroll-margin-top: 96px;
  scroll-margin-bottom: 28px;
}

/* 诗画寻色笺 */
.poetry-section {
  margin-top: 24px;
}

.poetry-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 14px;
}

.poetry-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.poetry-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.poetry-batch-btn {
  padding: 6px 13px;
  font-size: 12.5px;
}

.poetry-count-tag {
  font-size: 12px;
  color: var(--ink-muted);
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--bg-paper);
  border: 1px solid var(--border-soft);
}

.poetry-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.poem-slip {
  position: relative;
  padding: 16px 16px 14px 22px;
  display: flex;
  flex-direction: column;
  gap: 11px;
  overflow: hidden;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.poem-slip::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 7px;
  background: var(--slip-hex);
  border-right: 1px solid rgba(58, 47, 40, 0.22);
}

.poem-slip:hover {
  transform: translateY(-2px);
}

.poem-slip-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.poem-slip-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.poem-swatch-dot {
  width: 14px;
  height: 14px;
  border-radius: 4px;
  border: 1px solid rgba(58, 47, 40, 0.35);
  flex-shrink: 0;
}

.poem-color-link {
  font-family: var(--font-serif);
  font-size: 17px;
  font-weight: 700;
  color: var(--ink-primary);
  text-decoration: none;
  transition: color 0.16s ease;
}

.poem-color-link:hover,
.poem-color-link:focus-visible {
  color: var(--seal-red);
}

.poem-hex {
  font-family: Consolas, monospace;
  font-size: 11px;
  color: var(--ink-muted);
}

.poem-dynasty {
  font-size: 11px;
  color: var(--ink-secondary);
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--bg-paper);
  border: 1px solid var(--border-soft);
  white-space: nowrap;
}

.poem-quote {
  margin: 0;
  padding: 11px 12px;
  border-radius: 6px;
  background: var(--bg-paper);
  border-left: 3px solid var(--slip-hex);
  font-family: var(--font-serif);
  font-size: 14.5px;
  line-height: 1.7;
  color: var(--ink-primary);
  flex: 1;
}

.poem-meta {
  font-size: 11.5px;
  color: var(--ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.poem-actions {
  display: flex;
  gap: 6px;
}

.poem-actions .mini-btn {
  flex: 1;
  text-align: center;
}

@media (max-width: 1040px) {
  .poetry-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 960px) {
  .quiz-layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 680px) {
  .poetry-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .quiz-options {
    grid-template-columns: 1fr;
  }
}
</style>
