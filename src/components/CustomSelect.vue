<script setup>
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'

const props = defineProps({
  modelValue: {
    type: [String, Number],
    required: true
  },
  options: {
    type: Array,
    required: true
    // [{ value, label, hex? }]
  },
  ariaLabel: {
    type: String,
    default: '下拉选择'
  },
  minWidth: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['update:modelValue', 'change'])

const open = ref(false)
const openingUp = ref(false)
const highlightedIdx = ref(-1)
const triggerRef = ref(null)
const menuRef = ref(null)
const menuStyle = ref({})
const uid = `cs-${Math.random().toString(36).slice(2, 8)}`

const normalizedOptions = computed(() =>
  props.options.map((opt) =>
    typeof opt === 'object' && opt !== null
      ? { value: opt.value, label: opt.label, hex: opt.hex || '' }
      : { value: opt, label: String(opt), hex: '' }
  )
)

const selectedOption = computed(
  () =>
    normalizedOptions.value.find((o) => o.value === props.modelValue) ||
    normalizedOptions.value[0] || { value: '', label: '', hex: '' }
)

function updateMenuPosition() {
  const el = triggerRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const viewportH = window.innerHeight
  if (rect.bottom < 0 || rect.top > viewportH) {
    open.value = false
    return
  }
  const maxMenuH = 280
  const spaceBelow = viewportH - rect.bottom - 12
  const openUp = spaceBelow < 180 && rect.top > spaceBelow
  openingUp.value = openUp

  const width = Math.max(rect.width, 152)
  const left = Math.min(rect.left, window.innerWidth - width - 12)

  if (openUp) {
    menuStyle.value = {
      position: 'fixed',
      left: `${Math.max(12, left)}px`,
      bottom: `${viewportH - rect.top + 6}px`,
      width: `${width}px`,
      maxHeight: `${Math.min(maxMenuH, rect.top - 16)}px`
    }
  } else {
    menuStyle.value = {
      position: 'fixed',
      left: `${Math.max(12, left)}px`,
      top: `${rect.bottom + 6}px`,
      width: `${width}px`,
      maxHeight: `${Math.min(maxMenuH, Math.max(140, spaceBelow))}px`
    }
  }
}

async function openMenu() {
  open.value = true
  const cur = normalizedOptions.value.findIndex((o) => o.value === props.modelValue)
  highlightedIdx.value = cur >= 0 ? cur : 0
  updateMenuPosition()
  await nextTick()
  const activeItem = menuRef.value?.querySelector('.cs-option.is-selected')
  activeItem?.scrollIntoView({ block: 'nearest' })
}

async function toggleMenu() {
  if (open.value) {
    open.value = false
  } else {
    await openMenu()
  }
}

function selectOption(opt) {
  emit('update:modelValue', opt.value)
  emit('change', opt.value)
  open.value = false
  triggerRef.value?.focus()
}

function scrollHighlightedIntoView() {
  nextTick(() => {
    const items = menuRef.value?.querySelectorAll('.cs-option')
    items?.[highlightedIdx.value]?.scrollIntoView({ block: 'nearest' })
  })
}

function onTriggerKeyDown(e) {
  const len = normalizedOptions.value.length
  if (!len) return
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!open.value) {
      openMenu()
      return
    }
    const delta = e.key === 'ArrowDown' ? 1 : -1
    highlightedIdx.value = (highlightedIdx.value + delta + len) % len
    scrollHighlightedIntoView()
  } else if (e.key === 'Home' && open.value) {
    e.preventDefault()
    highlightedIdx.value = 0
    scrollHighlightedIntoView()
  } else if (e.key === 'End' && open.value) {
    e.preventDefault()
    highlightedIdx.value = len - 1
    scrollHighlightedIntoView()
  } else if ((e.key === 'Enter' || e.key === ' ') && open.value) {
    e.preventDefault()
    const target = normalizedOptions.value[highlightedIdx.value]
    if (target) selectOption(target)
  } else if (e.key === 'Tab' && open.value) {
    open.value = false
  } else if (e.key === 'Escape' && open.value) {
    e.preventDefault()
    open.value = false
  }
}

function onDocClick(e) {
  if (!open.value) return
  const t = e.target
  if (triggerRef.value?.contains(t) || menuRef.value?.contains(t)) return
  open.value = false
}

function onKeyDown(e) {
  if (e.key === 'Escape' && open.value) {
    open.value = false
    triggerRef.value?.focus()
  }
}

function onViewportChange(e) {
  if (!open.value) return
  if (e?.type === 'scroll' && menuRef.value && e.target === menuRef.value) return
  updateMenuPosition()
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocClick)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('resize', onViewportChange)
  window.addEventListener('scroll', onViewportChange, true)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocClick)
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange, true)
})
</script>

<template>
  <div class="cs-root" :style="minWidth ? { minWidth } : undefined">
    <button
      ref="triggerRef"
      type="button"
      class="cs-trigger"
      :class="{ 'is-open': open }"
      :aria-label="ariaLabel"
      :aria-expanded="open"
      :aria-controls="open ? `${uid}-list` : undefined"
      :aria-activedescendant="open && highlightedIdx >= 0 ? `${uid}-opt-${highlightedIdx}` : undefined"
      aria-haspopup="listbox"
      @click="toggleMenu"
      @keydown="onTriggerKeyDown"
    >
      <span class="cs-value">
        <span
          v-if="selectedOption.hex"
          class="cs-dot"
          :style="{ background: selectedOption.hex }"
        ></span>
        <span class="cs-label">{{ selectedOption.label }}</span>
      </span>
      <svg
        class="cs-chevron"
        viewBox="0 0 16 16"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M4 6l4 4 4-4" />
      </svg>
    </button>

    <Teleport to="body">
      <Transition :name="openingUp ? 'cs-pop-up' : 'cs-pop'">
        <ul
          v-if="open"
          :id="`${uid}-list`"
          ref="menuRef"
          class="cs-menu"
          role="listbox"
          :style="menuStyle"
        >
          <li
            v-for="(opt, idx) in normalizedOptions"
            :id="`${uid}-opt-${idx}`"
            :key="opt.value"
            role="option"
            class="cs-option"
            :class="{
              'is-selected': opt.value === modelValue,
              'is-highlighted': idx === highlightedIdx
            }"
            :aria-selected="opt.value === modelValue"
            @mouseenter="highlightedIdx = idx"
            @click="selectOption(opt)"
          >
            <span class="cs-opt-main">
              <span v-if="opt.hex" class="cs-dot" :style="{ background: opt.hex }"></span>
              <span class="cs-opt-label">{{ opt.label }}</span>
            </span>
            <svg
              v-if="opt.value === modelValue"
              class="cs-check"
              viewBox="0 0 16 16"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M3.5 8.5L6.5 11.5L12.5 5" />
            </svg>
          </li>
        </ul>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.cs-root {
  position: relative;
  display: inline-flex;
  max-width: 100%;
}

.cs-trigger {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 14px 8px 16px;
  border-radius: 999px;
  border: 1.5px solid var(--border-soft);
  background: var(--bg-paper);
  color: var(--ink-primary);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.4;
  cursor: pointer;
  outline: none;
  transition: border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
}

.cs-trigger:hover {
  border-color: rgba(58, 47, 40, 0.45);
}

.cs-trigger.is-open,
.cs-trigger:focus-visible {
  border-color: var(--border-ink);
  background: var(--bg-silk);
}

.cs-value {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.cs-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cs-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1px solid rgba(58, 47, 40, 0.28);
  flex-shrink: 0;
}

.cs-chevron {
  color: var(--ink-secondary);
  flex-shrink: 0;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

.cs-trigger.is-open .cs-chevron {
  transform: rotate(180deg);
  color: var(--seal-red);
}
</style>

<style>
.cs-menu {
  z-index: 9999;
  list-style: none;
  margin: 0;
  padding: 6px;
  border-radius: 14px;
  border: 1.5px solid var(--border-ink);
  background: var(--bg-silk);
  box-shadow: 0 14px 32px rgba(45, 36, 28, 0.16), 3px 3px 0 rgba(58, 47, 40, 0.1);
  overflow-y: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.cs-menu::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

.cs-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 9px;
  font-size: 13px;
  color: var(--ink-primary);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.cs-option:hover,
.cs-option.is-highlighted {
  background: rgba(156, 75, 65, 0.09);
}

.cs-option.is-selected {
  background: rgba(156, 75, 65, 0.14);
  color: var(--seal-red);
  font-weight: 600;
}

.cs-opt-main {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.cs-opt-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cs-option .cs-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1px solid rgba(58, 47, 40, 0.26);
  flex-shrink: 0;
}

.cs-check {
  color: var(--seal-red);
  flex-shrink: 0;
}

.cs-pop-enter-active,
.cs-pop-leave-active,
.cs-pop-up-enter-active,
.cs-pop-up-leave-active {
  transition: opacity 0.16s ease, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}

.cs-pop-enter-from,
.cs-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}

.cs-pop-up-enter-from,
.cs-pop-up-leave-to {
  opacity: 0;
  transform: translateY(4px) scale(0.98);
}
</style>
