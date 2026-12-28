import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the same build loads on web, Capacitor (Android), and Electron (file://).
export default defineConfig({
  plugins: [react()],
  base: './',
});
