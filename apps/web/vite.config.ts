import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// no desenvolvimento o Vite repassa /api para o Nest rodando no notebook
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8110',
    },
  },
});
