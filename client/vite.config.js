import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, PROJECT_ROOT, '');
  const clientPort = Number(env.CLIENT_PORT);
  const previewPort = Number(env.CLIENT_PREVIEW_PORT);
  const apiTarget = env.API_PROXY_TARGET || (env.PORT ? `http://127.0.0.1:${env.PORT}` : '');

  if (!clientPort) {
    throw new Error('Missing CLIENT_PORT in root .env');
  }
  if (!previewPort) {
    throw new Error('Missing CLIENT_PREVIEW_PORT in root .env');
  }
  if (!apiTarget) {
    throw new Error('Missing API_PROXY_TARGET or PORT in root .env');
  }

  const proxyConfig = {
    '/api': {
      target: apiTarget,
      changeOrigin: true,
      configure: (proxy) => {
        proxy.on('error', (err) => {
          console.error(`[Vite Proxy] Cannot reach backend at ${apiTarget}: ${err.message}`);
        });
      },
    },
  };

  return {
    envDir: PROJECT_ROOT,
    plugins: [react(), tailwindcss()],
    server: {
      host: true,
      port: clientPort,
      proxy: proxyConfig,
    },
    preview: {
      host: true,
      port: previewPort,
      proxy: proxyConfig,
    },
  };
});
