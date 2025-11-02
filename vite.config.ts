import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // set the allowed hosts for the dev server
  server: {
    host: true,
    allowedHosts: ['ed2e37600a3c.ngrok-free.app', '.localdomain.com'],
  }, 
  plugins: [react()],
})
