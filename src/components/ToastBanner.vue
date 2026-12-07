<script setup>
import { useThemeStore } from '@/stores/themeStore'

const store = useThemeStore()
</script>

<template>
  <div class="toast" :class="{ show: store.toastVisible }" role="status" aria-live="polite">
    {{ store.toastMessage }}
  </div>
</template>

<style scoped>
.toast {
  position: fixed;
  top: 74px;
  left: 50%;
  max-width: calc(100vw - 32px);
  text-align: center;
  transform: translateX(-50%) translateY(-12px);
  background: var(--ink-primary);
  color: #faf6f0;
  border: 1.5px solid #faf6f0;
  padding: 9px 20px;
  border-radius: 999px;
  font-size: 13px;
  line-height: 1.4;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
  z-index: 999;
  box-shadow: 0 8px 24px rgba(34, 28, 24, 0.28);
}

.toast.show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
</style>
