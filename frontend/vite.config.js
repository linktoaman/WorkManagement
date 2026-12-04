import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const { API_PROXY_TARGET = 'http://127.0.0.1:8000' } = loadEnv(
    mode, process.cwd(), 'API_PROXY_TARGET',
  );
  const proxy = {
    '^/api(?:/|\\?|$)': API_PROXY_TARGET,
    '^/auth(?:/|\\?|$)': API_PROXY_TARGET,
  };

  return { plugins: [react()], server: { proxy }, preview: { proxy } };
});
