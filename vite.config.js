import { rmSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Remove superseded historical GLBs (retained in public/models for regression tests) and unused Draco encoder from production dist/
const UNUSED_DIST_ASSETS = [
  'models/roads_r29.glb',
  'models/roads_r32.glb',
  'models/roads_r33.glb',
  'models/roads_r34.glb',
  'models/roads_r35.glb',
  'models/roads_r36.glb',
  'models/roads_r38.glb',
  'models/west_r38.glb',
  'models/service_r38.glb',
  'models/route_r42.glb',
  'models/entry_r46.glb',
  'models/entry_r47.glb',
  'models/entry_r48.glb',
  'models/roads_r40.glb',
  'models/west_r40.glb',
  'models/dining_r31.glb',
  'models/yifan_r30.glb',
  'models/science_r26.glb',
  'draco/draco_encoder.js',
];

function pruneUnusedDistAssets() {
  let outDir = 'dist';
  return {
    name: 'prune-unused-dist-assets',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      for (const rel of UNUSED_DIST_ASSETS) {
        const target = resolve(outDir, rel);
        if (existsSync(target)) rmSync(target, { force: true });
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [pruneUnusedDistAssets()],
  server: {
    host: '0.0.0.0',
    port: 5178,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 5178,
    strictPort: true,
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 1200,
  },
});
