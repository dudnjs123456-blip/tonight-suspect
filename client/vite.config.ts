import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// host: true → 같은 와이파이의 휴대폰에서 http://<PC IP>:5173 으로 접속 가능
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/socket.io': { target: 'http://localhost:3001', ws: true },
      '/api': 'http://localhost:3001',
    },
  },
});
