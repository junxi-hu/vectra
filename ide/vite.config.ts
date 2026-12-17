import { defineConfig } from 'vite';

export default defineConfig({
  // 允许把构建产物放到官网 /ide/ 子路径，也可以部署在任意静态目录。
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5188,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 5188,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 1200,
  },
  worker: {
    format: 'es',
  },
});
