import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'path';

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    target: 'es2019',
    rollupOptions: {
      output: {
        manualChunks: {
          echarts: ['echarts'],
          leaflet: ['leaflet'],
          vendor: ['vue', 'vue-router', 'axios', 'lucide-vue-next'],
        },
      },
    },
  },
});
