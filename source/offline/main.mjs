import { createApp } from 'vue'
import '@fontsource-variable/nunito'
import '../app/assets/style.css'
import App from '../app.vue'

const game = createApp(App)
const components = import.meta.glob('../app/components/*.vue', { eager: true, import: 'default' })
for (const [path, component] of Object.entries(components)) {
  game.component(
    path
      .split('/')
      .at(-1)
      .replace(/\.vue$/, ''),
    component,
  )
}
game.mount('#__nuxt')
