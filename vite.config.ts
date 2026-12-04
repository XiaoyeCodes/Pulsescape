import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { gzipSync } from 'node:zlib'
export default defineConfig({
  base: './',
  resolve: { dedupe: ['react', 'react-dom'] },
  optimizeDeps: {
    include: [
      'three/examples/jsm/geometries/RoundedBoxGeometry.js',
      ...[
        'controls/OrbitControls',
        'environments/RoomEnvironment',
        'postprocessing/EffectComposer',
        'postprocessing/RenderPass',
        'postprocessing/BokehPass',
        'postprocessing/UnrealBloomPass',
        'postprocessing/ShaderPass',
        'postprocessing/OutputPass',
        'libs/lil-gui.module.min',
      ].map((path) => 'three/addons/' + path + '.js'),
    ],
  },
  plugins: [
    react(),
    {
      name: 'initial-js-budget',
      generateBundle(_, bundle) {
        const initial = new Set<string>()
        const visit = (name: string) => {
          const chunk = bundle[name]
          if (!chunk || chunk.type !== 'chunk' || initial.has(name)) return
          initial.add(name)
          chunk.imports.forEach(visit)
        }
        for (const chunk of Object.values(bundle))
          if (
            chunk.type === 'chunk' &&
            ((chunk.facadeModuleId
              ?.replaceAll('\\', '/')
              .endsWith('/index.html') &&
              !chunk.facadeModuleId
                .replaceAll('\\', '/')
                .includes('/elegant/')) ||
              chunk.facadeModuleId?.endsWith('/presets/terrain/index.ts'))
          )
            visit(chunk.fileName)
        let bytes = 0
        for (const name of initial) {
          const chunk = bundle[name]
          if (chunk.type === 'chunk') bytes += gzipSync(chunk.code).byteLength
        }
        console.log(
          `Initial studio JS with terrain: ${(bytes / 1024).toFixed(1)} KiB gzip`,
        )
        if (bytes >= 250 * 1024)
          this.error('Initial studio JS exceeds 250 KiB gzip')
      },
    },
  ],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: [
        'index.html',
        'elegant/index.html',
        ...[1, 2, 3, 4, 5].map((i) => 'elegant/stage-' + i + '/index.html'),
      ],
    },
  },
  worker: { format: 'es' },
})
