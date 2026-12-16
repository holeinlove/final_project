import tailwindcss from '@tailwindcss/vite'
export default defineNuxtConfig({
  compatibilityDate: '2025-10-01',
  ssr: false,
  devtools: { enabled: false },
  telemetry: false,
  components: [{ path: '~/app/components', pathPrefix: false }],
  css: ['@fontsource-variable/nunito', '~/app/assets/style.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'zh-Hant-TW' },
      title: '心動頻率｜線上聊天模擬攻略傳',
      meta: [
        {
          name: 'viewport',
          content:
            'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content',
        },
        { name: 'theme-color', content: '#fff9f2' },
        { name: 'description', content: '四位虛構角色，十二次回覆。從一段對話，練習接住彼此的心情。' },
      ],
      link: [{ rel: 'icon', href: '/heart.svg', type: 'image/svg+xml' }],
    },
  },
  vite: { plugins: [tailwindcss() as never], server: { fs: { strict: true } } },
  nitro: { compressPublicAssets: false },
  typescript: { strict: true, tsConfig: { compilerOptions: { noUncheckedIndexedAccess: false } } },
})
