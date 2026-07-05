import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // relative base so the build works both at a domain root and under a
  // GitHub Pages project path (https://<user>.github.io/<repo>/)
  base: './',
  plugins: [react()],
})
