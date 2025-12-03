import { createApp } from 'vue'
import '@/assets/main.scss'
import { routeState } from './router'
import App from './App.vue'
import ArcoVue from '@arco-design/web-vue'
import '@arco-design/web-vue/dist/arco.css'
import ArcoVueIcon from '@arco-design/web-vue/es/icon'
import '@arco-design/web-vue/dist/arco.css'
import piniaStore from '@/store'
import { registerCommonComponent } from './components'
import { Buffer } from 'buffer'
import '@/assets/font/font.scss'
import { useAuthOutStore } from './store/modules/auth'
// `@coinbase-wallet/sdk` uses `Buffer`
globalThis.Buffer = Buffer

console.log('id', import.meta.env.VITE_PROJECT_ID)
// 确保环境变量存在
if (!import.meta.env.VITE_PROJECT_ID) {
  throw new Error('VITE_PROJECT_ID is not defined in environment variables')
}
const app = createApp(App)
async function bootstrap() {
  const authStore = useAuthOutStore()
  try {
    await authStore.initAppkit()
  } catch (err) {
    console.log('AppKit 初始化失败：', err)
    alert('钱包服务初始化失败，请刷新页面重试"')
  }
  const router = await routeState.initRouter() // 异步初始化路由
  registerCommonComponent(app)
  app
    .use(ArcoVue, {
      // 用于改变使用组件时的前缀名称
      componentPrefix: 'arco',
    })

    .use(router)
    .use(piniaStore)
    .use(ArcoVueIcon)
    // .use(appKitPlugin) // 使用包装器插件
    .mount('#app')
}
bootstrap()
