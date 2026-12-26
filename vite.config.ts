import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(() => {
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react(), tailwindcss()],
      resolve: {
        dedupe: ['react', 'react-dom'],
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      optimizeDeps: {
        include: ['react', 'react-dom', '@phosphor-icons/react'],
      },
      build: {
        cssCodeSplit: true,
        chunkSizeWarningLimit: 1000,
        rollupOptions: {
          output: {
            manualChunks(id) {
              if (id.includes('node_modules')) {
                if (id.includes('lucide-react')) {
                  return 'vendor-icons';
                }
                if (id.includes('recharts') || id.includes('d3') || id.includes('victory') || id.includes('pathval')) {
                  return 'vendor-charts';
                }
                if (id.includes('@supabase') || id.includes('supabase')) {
                  return 'vendor-supabase';
                }
                if (id.includes('framer-motion') || id.includes('motion')) {
                  return 'vendor-animations';
                }
                return 'vendor-core';
              }
            }
          }
        }
      }
    };
});
