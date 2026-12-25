import { existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import angular from '@analogjs/vite-plugin-angular'
import { defineConfig } from 'vite'

const root = import.meta.dirname
// The start page, and every folder with a page of its own. An earlier build has pages, too.
const pages = ['.', ...readdirSync(root).filter((dir) => dir !== 'dist')].map((dir) => resolve(root, dir, 'index.html')).filter((file) => existsSync(file))

export default defineConfig({
  plugins: [angular()],
  // The Angular plugin turns esbuild off unless it is configured, and Vite 7 then does not minify.
  esbuild: {},
  // The build works under any path.
  base: './',
  build: { rollupOptions: { input: pages } },
  server: { port: 5175 },
})
