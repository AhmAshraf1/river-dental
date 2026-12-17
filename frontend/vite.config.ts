import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      // Alias @ to the src directory
      '@': path.resolve(__dirname, './src'),
    },
  },

  // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
  assetsInclude: ['**/*.svg', '**/*.csv'],

  build: {
    rollupOptions: {
      output: {
        // Vendor chunking. country-state-city is only imported by lazy form pages,
        // so it stays out of the entry chunk.
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'react'
          if (/node_modules\/(@mui|@emotion)\//.test(id)) return 'mui'
          if (id.includes('/node_modules/@radix-ui/')) return 'radix'
          if (id.includes('/node_modules/@supabase/')) return 'supabase'
          if (/node_modules\/(recharts|recharts-scale|victory-vendor|d3-[^/]+)\//.test(id)) return 'charts'
          if (id.includes('/node_modules/country-state-city/')) return 'geo'
          if (id.includes('/node_modules/libphonenumber-js/')) return 'phone'
          // Tiny helpers shared by app code AND recharts/radix: without an explicit chunk,
          // Rollup hoists them into 'charts', which then becomes a static import of the entry.
          if (/node_modules\/(clsx|tailwind-merge|class-variance-authority)\//.test(id)) return 'utils'
          return undefined
        },
      },
    },
  },
})
