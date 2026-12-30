import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCampusModels } from '../src/scene/assetLoader.js';

test('loadCampusModels prioritizes base model, caps concurrency, and emits monotonic aggregate progress', async () => {
  const started = [];
  let inFlight = 0;
  let peakInFlight = 0;
  const mockLoader = {
    load(url, onLoad, onProgress, onError) {
      started.push(url);
      inFlight++;
      peakInFlight = Math.max(peakInFlight, inFlight);
      setTimeout(() => {
        onProgress?.({ lengthComputable: true, loaded: 512 * 1024, total: 1024 * 1024 });
        setTimeout(() => {
          inFlight--;
          if (url.includes('fail.glb')) {
            onError?.(new Error('network fail'));
          } else {
            onProgress?.({ lengthComputable: true, loaded: 1024 * 1024, total: 1024 * 1024 });
            onLoad?.({ scene: { name: url } });
          }
        }, 5);
      }, 5);
    },
  };

  const pcts = [];
  const { basePromise, patchPromises, allSettled } = loadCampusModels(mockLoader, {
    baseUrl: './models/sylu_campus_1to1.glb',
    patchEntries: [
      { key: 'a', url: './models/a.glb', weight: 5 },
      { key: 'b', url: './models/b.glb', weight: 4 },
      { key: 'c', url: './models/fail.glb', weight: 2 },
      { key: 'd', url: './models/d.glb', weight: 1 },
      { key: 'e', url: './models/e.glb', weight: 1 },
    ],
    maxConcurrent: 3,
    onProgress: (pct) => pcts.push(pct),
  });

  await allSettled;
  assert.equal(started[0], './models/sylu_campus_1to1.glb', 'base model must start first');
  assert.ok(peakInFlight <= 3, `expected peak concurrency <= 3, got ${peakInFlight}`);
  const baseRes = await basePromise;
  assert.equal(baseRes.ok, true);
  assert.equal((await patchPromises.a).ok, true);
  assert.equal((await patchPromises.c).ok, false);
  assert.ok(pcts.length >= 2, 'must emit progress updates');
  for (let i = 1; i < pcts.length; i++) {
    assert.ok(pcts[i] >= pcts[i - 1], `progress must be monotonic: ${pcts}`);
  }
  assert.equal(pcts[pcts.length - 1], 84, 'final download progress reaches 84%');
});
