import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import archiveApi from './archiveApi.mjs';

// https://vitejs.dev/config/
export default defineConfig({
    base: './',
    plugins: [
        react(),
        archiveApi(),
    ],
    server: {
        port: 8080,
        // Shares one crew journal with `npm run terminal` during local development.
        proxy: {
            '/api': 'http://127.0.0.1:3000'
        }
    }
})
