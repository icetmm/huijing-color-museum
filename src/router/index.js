import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'

const routes = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: { title: '首页 · 绘境中国传统色数字博物馆' }
  },
  {
    path: '/palette',
    name: 'palette',
    component: () => import('@/views/PaletteView.vue'),
    meta: { title: '传统色谱 | 绘境' }
  },
  {
    path: '/color/:id',
    name: 'color-detail',
    component: () => import('@/views/ColorDetailView.vue'),
    meta: { title: '颜料档案 | 绘境' }
  },
  {
    path: '/lab',
    name: 'lab',
    component: () => import('@/views/LabView.vue'),
    meta: { title: '以图寻色 · 色彩实验室 | 绘境' }
  },
  {
    path: '/explore',
    name: 'explore',
    component: () => import('@/views/ExploreView.vue'),
    meta: { title: '听诗辨色 · 东方雅集挑战 | 绘境' }
  },
  {
    path: '/museum',
    name: 'museum',
    component: () => import('@/views/MuseumView.vue'),
    meta: { title: '非遗 · 寻色展厅 | 绘境' }
  },
  {
    path: '/tokens',
    name: 'tokens',
    component: () => import('@/views/TokensView.vue'),
    meta: { title: '我的色单 · 东方色彩策展台 | 绘境' }
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.path === from.path && !to.hash) return false
    return { top: 0, behavior: 'smooth' }
  }
})

router.afterEach((to) => {
  if (to.meta?.title) {
    document.title = to.meta.title
  }
})

export default router
