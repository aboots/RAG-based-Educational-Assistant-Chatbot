// https://nuxt.com/docs/api/configuration/nuxt-config

export default defineNuxtConfig({
  compatibilityDate: '2024-04-03',
  logLevel: 'info',
  devtools: { enabled: true },
  plugins: [
    '~/plugins/fontawesome.js'  // Register the FontAwesome plugin
  ]
})
