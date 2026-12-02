import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import boundary from '../../scripts/v1-boundary.cjs';

const v1Boundary = () => ({ name: 'physique-v1-boundary', enforce: 'pre',
  resolveId(id) { boundary.assertV1Module(id); return null; },
  generateBundle() {
  const modules = [...this.getModuleIds()];
  modules.forEach(boundary.assertV1Module);
  this.emitFile({ type: 'asset', fileName: 'v1-build.json', source: JSON.stringify({ productVersion: 1, privatePrototypeModules: 0, modules: modules.length }) });
} });
import { viteSingleFile } from 'vite-plugin-singlefile';

// "npm run build:single" gera um único index.html com tudo embutido (útil para publicar como página estática simples)
export default defineConfig(({ mode }) => ({
  plugins: [react(), v1Boundary(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  resolve: { alias: { '@physique/api': fileURLToPath(new URL('../../packages/api-client/src/index.js', import.meta.url)) } },
  base: mode === 'single' ? './' : '/',
  server: {
    host: '127.0.0.1', port: 5173, strictPort: true,
    proxy: { '/profissional': { target: `http://127.0.0.1:${process.env.PHYSIQUE_LOCAL_API_PORT || '18080'}`, changeOrigin: false } }
  }
}));
