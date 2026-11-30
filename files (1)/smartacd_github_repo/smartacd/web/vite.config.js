import {defineConfig} from 'vite';import react from '@vitejs/plugin-react';
// Builds into ../backend/public so the Node server serves the API and the website together.
export default defineConfig({plugins:[react()],build:{outDir:'../backend/public',emptyOutDir:true},server:{proxy:{'/api':'http://localhost:3000'}}});
