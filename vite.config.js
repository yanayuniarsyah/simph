import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: ['simph.elyana.biz.id', 'localhost', '127.0.0.1'],
    proxy: {
      '/api': 'http://localhost:3001',
      '/uploads': 'http://localhost:3001',
    },
  },
  preview: {
    allowedHosts: ['simph.elyana.biz.id', 'localhost', '127.0.0.1'],
  },
})
