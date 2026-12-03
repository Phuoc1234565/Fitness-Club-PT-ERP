import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'showcase',
  base: './',
  envDir: false,
  publicDir: false,
  appType: 'mpa',
  plugins: [react()],
  preview: { host: '127.0.0.1', port: 4178, strictPort: true },
});
