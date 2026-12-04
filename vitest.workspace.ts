import { defineWorkspace } from 'vitest/config'
export default defineWorkspace([
  { test: { name: 'signal', include: ['tests/unit/**/*.test.ts'] } },
  {
    extends: './vite.config.ts',
    cacheDir: 'node_modules/.vite-browser-tests',
    test: {
      name: 'studio-browser',
      include: ['tests/browser/**/*.test.tsx'],
      testTimeout: 45000,
      browser: {
        enabled: true,
        headless: true,
        name: 'chromium',
        provider: 'playwright',
        providerOptions: {
          launch: {
            args: [
              '--mute-audio',
              '--autoplay-policy=no-user-gesture-required',
              '--use-fake-device-for-media-stream',
              '--enable-unsafe-swiftshader',
            ],
          },
        },
        viewport: { width: 1200, height: 800 },
      },
    },
  },
])
