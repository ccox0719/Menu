import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Libraries change far less often than the app. Keeping them in their own
// hashed files means an app update re-downloads only the small app chunk;
// phones keep React and Supabase cached.
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'supabase', test: /node_modules[\\/](@supabase|tslib|iceberg-js)[\\/]/ },
            { name: 'icons', test: /node_modules[\\/]lucide-react[\\/]/ },
          ],
        },
      },
    },
  },
});
