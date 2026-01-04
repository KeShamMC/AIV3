import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  base: './', // Ensures relative paths for assets so it works on any host/subdirectory
  build: {
    outDir: 'dist',
    sourcemap: false
  }
});