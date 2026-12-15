/// <reference types="vitest/config" />
import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { handleQualityFollowUpApi } from './src/Utils/qualityFollowUpSync'

function readRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', chunk => {
      raw += String(chunk ?? '')
    })
    req.on('end', () => resolve(raw))
    req.on('error', reject)
  })
}

function qualityFollowUpApi(): Plugin {
  return {
    name: 'quality-follow-up-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.envDir, '')
      return () => {
        server.middlewares.stack.unshift({
          route: '',
          handle(req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) {
            const path = req.url?.split('?')[0]
            if (path !== '/api/quality-follow-up') {
              next()
              return
            }
            readRequestBody(req)
              .then(raw => handleQualityFollowUpApi(req.method, req.method === 'GET' ? null : raw, {
                webAppUrl: env.QUALITY_SHEET_WEBAPP_URL
              }))
              .then(result => {
                res.statusCode = result.status
                res.setHeader('Content-Type', 'application/json; charset=utf-8')
                res.end(JSON.stringify(result.body))
              })
              .catch(error => {
                const message = error instanceof Error ? error.message : 'Failed to reach the quality sheet'
                res.statusCode = 502
                res.setHeader('Content-Type', 'application/json; charset=utf-8')
                res.end(JSON.stringify({ error: message }))
              })
          }
        })
      }
    }
  }
}

export default defineConfig({
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    open: true
  },
  preview: {
    host: true,
    port: 4173,
    strictPort: true,
    open: true
  },
  plugins: [
    qualityFollowUpApi(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['pwa-192x192.png', 'pwa-512x512.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Assembly Line Tracking System',
        short_name: 'ALTS',
        description: 'نظام متابعة خط التجميع — Assembly Line Tracking System',
        theme_color: '#020617',
        background_color: '#020617',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        lang: 'ar',
        dir: 'rtl',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        importScripts: ['badge-sw.js'],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api/]
      },
      devOptions: {
        enabled: false
      }
    })
  ],
  optimizeDeps: {
    include: ['papaparse', 'xlsx', 'jspdf', 'html2canvas']
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    pool: 'threads',
    maxWorkers: 1
  }
})
