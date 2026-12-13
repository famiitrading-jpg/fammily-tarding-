import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// NEXT_PUBLIC_ is accepted too, so Supabase/Vercel integration variable names work as-is.
export default defineConfig({ plugins: [react()], envPrefix: ['VITE_', 'NEXT_PUBLIC_'], build: { chunkSizeWarningLimit: 1500 } });
