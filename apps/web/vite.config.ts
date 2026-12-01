import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
export default defineConfig(({mode}) => {
  const env = {...loadEnv(mode, '../..', ''), ...process.env};
  return {
    plugins: [react(), tailwind()],
    optimizeDeps: { include: ['qrcode', '@zxing/browser', 'react-hook-form', '@hookform/resolvers/zod', 'zod'] },
    server: { proxy: { '/api/socket.io': {target:'http://127.0.0.1:'+(env.PORT || '3100'),ws:true}, '/api': 'http://127.0.0.1:' + (env.PORT || '3100') } },
  };
});
