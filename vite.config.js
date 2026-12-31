import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages de proyecto: la app se sirve en /panel-financiero/
export default defineConfig({
  base: '/panel-financiero/',
  build: { outDir: 'docs', emptyOutDir: true },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg'],
      manifest: {
        name: 'Panel Financiero',
        short_name: 'Panel Fin.',
        description: 'Análisis, diagnóstico, previsión de tesorería y valoración de empresas.',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        background_color: '#0b0f17',
        theme_color: '#0f766e',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      }
    })
  ]
})
