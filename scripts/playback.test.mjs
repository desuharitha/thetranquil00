import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

// Exercise the real adapter offline; no media downloads or cloud changes.
test('R2 adapter exposes only the three samples and reuses its catalog request', async () => {
  const catalog = JSON.parse(await readFile(new URL('../r2-catalog.json', import.meta.url)));
  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async () => { requests++; return { ok: true, json: async () => catalog }; };
  try {
    const { getMediaService, r2MediaService } = await import('../src/services/mediaService.js');
    assert.equal(getMediaService(), r2MediaService);
    const [items, home] = await Promise.all([r2MediaService.listMedia(), r2MediaService.getHomeSections()]);
    assert.equal(items.length, 3);
    assert.deepEqual(items.map(i => i.mediaType), ['video', 'video', 'audio']);
    assert.deepEqual(home.featured, items.map(i => i.id));
    for (const item of items) {
      assert.equal(item.artist, 'Tranquil');
      assert.equal(item.sourceProvider, 'r2');
      assert.equal(item.duration, 0); // Unknown until the media element loads metadata.
      assert.equal(await r2MediaService.resolveStreamUrl(item), catalog.tracks.find(t => t.id === item.id).url);
    }
    assert.equal(await r2MediaService.resolveStreamUrl({ id: 'unavailable' }), null);
    assert.equal(requests, 1);
  } finally { globalThis.fetch = originalFetch; }
});
