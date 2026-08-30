/// <reference types="vitest" />
import path from 'path'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { loadEnv } from 'vite'

// The service worker's Supabase runtime-cache rule (below) needs the project
// origin at build time. Reading it from the environment keeps deploys portable:
// with the ref hardcoded, pointing the app at a different Supabase project
// silently stops matching and API responses quietly stop being cached for
// offline use, with no error anywhere to notice. Mode is fixed here because the
// repo has a single `.env` and no mode-specific overrides, so `loadEnv` would
// resolve identically either way.
const SUPABASE_URL = loadEnv('production', process.cwd(), '').VITE_SUPABASE_URL?.replace(/\/+$/, '')
const supabaseCachePattern = SUPABASE_URL
  ? new RegExp(`^${SUPABASE_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/.*`, 'i')
  : /^https:\/\/[a-z0-9-]+\.supabase\.co\/.*/i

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
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/apple-touch-icon-180.png'],
      manifest: {
        name: 'DevSched',
        short_name: 'DevSched',
        description: 'Centralized Academic Workload Optimization and Collaborative Project Tracking',
        // Chrome's UI tint and the splash ground. These have to agree with the
        // `theme-color` meta tags in index.html and with --color-ink /
        // --color-canvas in src/index.scss, or the installed app flashes a
        // different colour on launch than the shell it opens into.
        theme_color: '#171216',
        background_color: '#f1f2f4',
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
          { src: '/icons/devsched-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/devsched-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/devsched-1024.png', sizes: '1024x1024', type: 'image/png', purpose: 'any' },
          // Full-bleed ground with the mark scaled into the 80% safe zone. The
          // old maskable drew its glyph across 42% of the canvas, so launchers
          // cropped it to a small mark floating in a white square.
          { src: '/icons/devsched-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/devsched-mono-512.png', sizes: '512x512', type: 'image/png', purpose: 'monochrome' },
        ],
        screenshots: [
          { src: '/screenshots/desktop-dashboard.png', sizes: '1280x800', type: 'image/png', form_factor: 'wide', label: 'DevSched dashboard on desktop' },
          { src: '/screenshots/mobile-dashboard.png', sizes: '390x844', type: 'image/png', form_factor: 'narrow', label: 'DevSched dashboard on mobile' },
        ],
        shortcuts: [
          { name: 'My Tasks', short_name: 'Tasks', url: '/tasks', icons: [{ src: '/icons/devsched-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Calendar', short_name: 'Calendar', url: '/calendar', icons: [{ src: '/icons/devsched-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Notifications', short_name: 'Alerts', url: '/notifications', icons: [{ src: '/icons/devsched-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api/],
        importScripts: ['push-sw.js'],
        runtimeCaching: [
          {
            urlPattern: supabaseCachePattern,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
              expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 },
            },
          },
        ],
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
