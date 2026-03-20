import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// During development Vite runs on :5173 and proxies /api/* to the Go BFF on :8080.
// For production, `make build-ui` outputs to ui/dist which Go serves directly.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
