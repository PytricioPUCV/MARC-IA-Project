import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
  },
  // El backend solo admite por CORS los puertos 5173-5175 en local
  // (el puerto por defecto de preview, 4173, quedaría bloqueado).
  preview: {
    port: 5174,
  },
  server: {
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      // Solo las imágenes que sirve el backend. Un proxy sobre todo '/assets'
      // intercepta también el JS y CSS del build y rompe `npm run preview`.
      '/assets/building-images': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      }
    }
  }
})
