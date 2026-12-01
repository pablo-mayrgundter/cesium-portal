/// <reference types="vitest/config" />
import { defineConfig } from 'vite'

// One page, the guest. `base: './'` so the build works under any path
// (GitHub Pages serves it at /cesium-portal/).
export default defineConfig({
  base: './',
  server: { port: 5191, strictPort: true },
  test: { environment: 'node' }
})
