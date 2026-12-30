// Priority-ordered bounded-concurrency GLB loader with monotonic aggregate progress tracking.
// Prevents connection starvation of sylu_campus_1to1.glb and eliminates the "stuck at 8%" stall.

export function loadCampusModels(gltfLoader, { baseUrl, patchEntries, maxConcurrent = 6, onProgress }) {
  const entries = [
    { key: '__base__', url: baseUrl, weight: 22 },
    ...patchEntries.map((item) => ({
      key: item.key,
      url: item.url,
      weight: item.weight || 1,
    })),
  ];

  const totalCount = entries.length;
  const totalWeight = entries.reduce((sum, item) => sum + item.weight, 0);
  const progressByKey = new Map(entries.map((item) => [item.key, { frac: 0, loaded: 0, done: false }]));

  let doneCount = 0;
  let lastPct = 8;
  let lastEmitAt = 0;

  const emitProgress = (force = false) => {
    if (!onProgress) return;
    const now = Date.now();
    if (!force && now - lastEmitAt < 80) return;
    lastEmitAt = now;

    let weightedDone = 0;
    let totalLoadedBytes = 0;
    for (const item of entries) {
      const st = progressByKey.get(item.key);
      weightedDone += item.weight * (st.done ? 1 : st.frac);
      totalLoadedBytes += st.loaded;
    }

    const ratio = totalWeight > 0 ? Math.min(1, weightedDone / totalWeight) : doneCount / Math.max(1, totalCount);
    const pct = Math.max(lastPct, Math.min(84, 8 + Math.round(ratio * 76)));
    lastPct = pct;
    const mbLoaded = (totalLoadedBytes / (1024 * 1024)).toFixed(1);
    onProgress(pct, `正在加载三维校园 (${doneCount}/${totalCount} · ${mbLoaded} MB)...`);
  };

  const resolvers = new Map();
  const promises = new Map();
  for (const item of entries) {
    promises.set(
      item.key,
      new Promise((resolve) => {
        resolvers.set(item.key, resolve);
      })
    );
  }

  let cursor = 0;
  const workerCount = Math.max(1, Math.min(maxConcurrent, entries.length));

  const runWorker = async () => {
    while (cursor < entries.length) {
      const idx = cursor++;
      const item = entries[idx];
      const st = progressByKey.get(item.key);
      try {
        const value = await new Promise((resolve, reject) => {
          gltfLoader.load(
            item.url,
            resolve,
            (xhr) => {
              if (!xhr) return;
              if (typeof xhr.loaded === 'number' && xhr.loaded > st.loaded) {
                st.loaded = xhr.loaded;
              }
              if (xhr.lengthComputable && xhr.total > 0) {
                st.frac = Math.min(0.99, xhr.loaded / xhr.total);
              } else if (st.loaded > 0) {
                const estBytes = item.weight * 1024 * 1024;
                st.frac = Math.min(0.95, st.loaded / Math.max(estBytes, 1));
              }
              emitProgress(false);
            },
            reject
          );
        });
        st.frac = 1;
        st.done = true;
        doneCount++;
        emitProgress(true);
        resolvers.get(item.key)({ ok: true, value });
      } catch (error) {
        st.frac = 1;
        st.done = true;
        doneCount++;
        emitProgress(true);
        resolvers.get(item.key)({ ok: false, error });
      }
    }
  };

  const workers = Array.from({ length: workerCount }, () => runWorker());
  const allSettled = Promise.all(workers);

  const patchPromises = {};
  for (const item of patchEntries) {
    patchPromises[item.key] = promises.get(item.key);
  }

  return {
    basePromise: promises.get('__base__'),
    patchPromises,
    allSettled,
  };
}
