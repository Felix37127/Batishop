import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        menuiserie: resolve(__dirname, 'menuiserie.html'),
        rayon: resolve(__dirname, 'rayon.html'),
      },
    },
  },
});
