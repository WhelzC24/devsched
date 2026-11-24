/// <reference types="vitest" />
import path from 'path'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  plugins: [
    tailwindcss(),
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/apple-touch-icon-180.png'],
      manifest: {
        name: 'DevSched',
        short_name: 'DevSched',
        description: 'Centralized Academic Workload Optimization and Collaborative Project Tracking',
        // Forest browser chrome and the cream launch canvas share the brand palette.
        theme_color: '#166534',
        background_color: '#FAF9F5',
        display: 'standalone',
        start_url: '/',
        id: '/',
        categories: ['education', 'productivity'],
        // One file per declared size. These three declarations previously all
        // pointed at a single 2048x2048 PNG, so a launcher asking for a 192px
        // icon downloaded 105 KB and downscaled it. `sizes` is a promise the
        // browser acts on without checking, so a wrong value is not cosmetic.
        // The `any` icons are opaque: a transparent `any` icon inherits
        // whatever the launcher sits it on, which put a maroon mark on
        // near-black on dark Android launchers.
        icons: [
          { src: '/icons/devsched-192.png?icon-version=20261030', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/devsched-512.png?icon-version=20261030', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/devsched-1024.png?icon-version=20261030', sizes: '1024x1024', type: 'image/png', purpose: 'any' },
          // Full-bleed ground with the mark scaled into the 80% safe zone. The
          // old maskable drew its glyph across 42% of the canvas, so launchers
          // cropped it to a small mark floating in a white square.
          { src: '/icons/devsched-maskable-512.png?icon-version=20261030', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/devsched-mono-512.png?icon-version=20261030', sizes: '512x512', type: 'image/png', purpose: 'monochrome' },
        ],
        shortcuts: [
          { name: 'My Tasks', short_name: 'Tasks', url: '/tasks', icons: [{ src: '/icons/devsched-192.png?icon-version=20261030', sizes: '192x192', type: 'image/png' }] },
          { name: 'Calendar', short_name: 'Calendar', url: '/calendar', icons: [{ src: '/icons/devsched-192.png?icon-version=20261030', sizes: '192x192', type: 'image/png' }] },
          { name: 'Notifications', short_name: 'Alerts', url: '/notifications', icons: [{ src: '/icons/devsched-192.png?icon-version=20261030', sizes: '192x192', type: 'image/png' }] },
        ],
      },
      workbox: {
        // Verification must reach the host, even with an older app cached.
        globIgnores: ['api/pwa-recovery.*'],
        // Claim existing tabs as soon as the user accepts an update. Without
        // this, skipWaiting activates the new worker but leaves the old worker
        // controlling the OAuth page until a later manual reload.
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,woff,woff2}'],
        // Versioned icon URLs bypass old immutable HTTP entries while still
        // matching the current revision in the offline precache.
        ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^icon-version$/],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api/],
        importScripts: ['push-sw.js'],
      },
    }),
  ],
  build: {
    target: 'es2020',
    minify: 'esbuild',
    cssMinify: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/') || id.includes('node_modules/react-router')) return 'vendor-react'
          if (id.includes('node_modules/framer-motion') || id.includes('node_modules/lucide') || id.includes('node_modules/sonner')) return 'vendor-ui'
          if (id.includes('node_modules/@supabase')) return 'vendor-supabase'
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
})
