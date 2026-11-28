import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

const ink = '#141613'

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, padding: 0, resizeOptions: { background: ink } },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: ink } },
  },
  images: ['public/logo.svg'],
})
