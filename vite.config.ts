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
      includeAssets: ['DevSchedIcon.png', 'DevSchedIcon-maskable.png'],
      manifest: {
        name: 'DevSched',
        short_name: 'DevSched',
        description: 'Centralized Academic Workload Optimization and Collaborative Project Tracking',
        theme_color: '#ff5734',
        background_color: '#f7f7f5',
        display: 'standalone',
        start_url: '/',
        id: '/',
        categories: ['education', 'productivity'],
        icons: [
          { src: '/DevSchedIcon.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/DevSchedIcon.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/DevSchedIcon.png', sizes: '2048x2048', type: 'image/png', purpose: 'any' },
          { src: '/DevSchedIcon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        screenshots: [
          { src: '/screenshots/desktop-dashboard.png', sizes: '1280x800', type: 'image/png', form_factor: 'wide', label: 'DevSched dashboard on desktop' },
          { src: '/screenshots/mobile-dashboard.png', sizes: '390x844', type: 'image/png', form_factor: 'narrow', label: 'DevSched dashboard on mobile' },
        ],
        shortcuts: [
          { name: 'My Tasks', short_name: 'Tasks', url: '/tasks', icons: [{ src: '/DevSchedIcon.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Calendar', short_name: 'Calendar', url: '/calendar', icons: [{ src: '/DevSchedIcon.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Notifications', short_name: 'Alerts', url: '/notifications', icons: [{ src: '/DevSchedIcon.png', sizes: '192x192', type: 'image/png' }] },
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
