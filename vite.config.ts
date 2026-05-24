import { defineConfig, loadEnv, type PluginOption } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'


function figmaAssetResolver() {
  return {
    name: 'figma-asset-resolver',
    resolveId(id: string) {
      if (id.startsWith('figma:asset/')) {
        const filename = id.replace('figma:asset/', '')
        return path.resolve(__dirname, 'src/assets', filename)
      }
    },
  }
}

export default defineConfig(async ({ mode }) => {
  const plugins: PluginOption[] = [
    figmaAssetResolver(),
    react(),
    tailwindcss(),
  ]

  // Dev-only: local /api/ai proxy (not used on Netlify production builds)
  if (mode === 'development') {
    const env = loadEnv(mode, process.cwd(), '')
    const geminiKey = env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY
    const { makataAiDevProxy } = await import('./vite-plugin-ai-proxy')
    plugins.splice(1, 0, makataAiDevProxy(geminiKey))
  }

  return {
    plugins,
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    assetsInclude: ['**/*.svg', '**/*.csv'],
  }
})
