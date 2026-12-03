import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
    base: './',
    plugins: [
        react(),
    ],
    server: {
        port: 8080,
        // Shares one crew journal with `npm run terminal` during local development.
        proxy: {
            '/api': 'http://127.0.0.1:3000'
        }
    }
})
