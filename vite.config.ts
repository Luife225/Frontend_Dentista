import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

// Vite config — https://vitejs.dev/config/
export default defineConfig({
  base: '/',
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)/,
              priority: 30,
            },
            {
              name: 'vendor-three',
              test: /node_modules[\\/]three/,
              priority: 25,
            },
            {
              name: 'vendor-motion',
              test: /node_modules[\\/](gsap|@gsap)/,
              priority: 20,
            },
            {
              name: 'vendor-icons',
              test: /node_modules[\\/]lucide-react/,
              priority: 15,
            },
            {
              name: 'vendor-vad',
              test: /node_modules[\\/](onnxruntime-web|@ricky0123)/,
              priority: 15,
            },
          ],
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: parseInt(process.env.PORT || '5173'),
    strictPort: false,
    allowedHosts: ['frontenddentista-production.up.railway.app', '.up.railway.app', '.railway.app', 'localhost'],
  },
  preview: {
    host: '0.0.0.0',
    port: parseInt(process.env.PORT || '4173'),
    allowedHosts: ['frontenddentista-production.up.railway.app', '.up.railway.app', '.railway.app', 'localhost'],
    headers: {
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    },
  },
})
