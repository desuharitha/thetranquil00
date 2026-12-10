import test from 'node:test';
import assert from 'node:assert/strict';
import { handleUpload } from '../worker/upload.mjs';

const id = 'upload_' + 'a'.repeat(32);
const metadata = { title: 'Test recording', album: 'Test album', categories: ['Telugu', 'Solo'], originalName: 'test.mp3', size: 4, duration: 12.5 };
function request(value = metadata, origin = 'https://desuharitha.github.io') {
  return new Request('https://uploads.example/uploads/' + id, {
    method: 'PUT', body: new Uint8Array(4),
    headers: {
      Origin: origin, Authorization: 'Bearer test-token',
      'Content-Type': 'audio/mpeg', 'Content-Length': String(value.size),
      'X-Upload-Metadata': encodeURIComponent(JSON.stringify(value)),
    },
  });
}

function fixture() {
  const objects = new Map();
  const writes = [];
  let puts = 0;
  let ownerStatus = 200;
  let registrationStatus = 200;
  const env = {
    FIREBASE_PROJECT_ID: 'test-project', R2_PUBLIC_BASE_URL: 'https://media.example',
    ALLOWED_ORIGINS: 'https://desuharitha.github.io',
    MEDIA: {
      head: async key => objects.get(key) ?? null,
      put: async (key, body, options) => {
        assert.equal(options.onlyIf.get('If-None-Match'), '*');
        const bytes = await new Response(body).arrayBuffer();
        if (objects.has(key)) return null;
        const stored = { size: bytes.byteLength, customMetadata: options.customMetadata };
        objects.set(key, stored);
        puts++;
        return stored;
      },
    },
  };
  const fetcher = async (url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    if (url.endsWith('/settings/owners')) return new Response('{}', { status: ownerStatus });
    assert.ok(url.endsWith('/catalog/metadata?updateMask.fieldPaths=recordings.' + id));
    assert.equal(options.method, 'PATCH');
    writes.push(JSON.parse(options.body));
    return new Response('{}', { status: registrationStatus });
  };
  return {
    run: req => handleUpload(req, env, fetcher), writes,
    puts: () => puts,
    deny: () => { ownerStatus = 403; },
    failRegistration: () => { registrationStatus = 503; },
    restoreRegistration: () => { registrationStatus = 200; },
  };
}

test('owner upload streams once and publishes metadata with a stable playback URL', async () => {
  const f = fixture();
  const result = await f.run(request());
  assert.equal(result.status, 200);
  const { recording } = await result.json();
  assert.equal(recording.playbackUrl, 'https://media.example/uploads/' + id + '.mp3');
  assert.equal(recording.duration, 12.5);
  assert.equal(f.puts(), 1);
  assert.ok(f.writes[0].fields.recordings.mapValue.fields[id]);
});

test('unauthorized accounts and foreign origins cannot write objects or catalog', async () => {
  const f = fixture();
  f.deny();
  assert.equal((await f.run(request())).status, 403);
  assert.equal((await f.run(request(metadata, 'https://untrusted.example'))).status, 403);
  assert.equal(f.puts(), 0);
  assert.equal(f.writes.length, 0);
});

test('invalid file extensions and oversized audio are rejected before storage', async () => {
  const f = fixture();
  assert.equal((await f.run(request({ ...metadata, originalName: 'script.html' }))).status, 400);
  assert.equal((await f.run(request({ ...metadata, size: 26 * 1024 * 1024 }))).status, 413);
  assert.equal(f.puts(), 0);
});

test('catalog failure can be retried without overwriting an R2 object', async () => {
  const f = fixture();
  f.failRegistration();
  const failed = await f.run(request());
  assert.equal(failed.status, 503);
  assert.equal((await failed.json()).uploaded, true);
  f.restoreRegistration();
  assert.equal((await f.run(request())).status, 200);
  assert.equal(f.puts(), 1);
});

test('reusing an upload ID with changed metadata is a conflict', async () => {
  const f = fixture();
  await f.run(request());
  assert.equal((await f.run(request({ ...metadata, title: 'Different recording' }))).status, 409);
  assert.equal(f.puts(), 1);
});

test('concurrent retries preserve the original object', async () => {
  const f = fixture();
  const results = await Promise.all([f.run(request()), f.run(request())]);
  assert.deepEqual(results.map(result => result.status), [200, 200]);
  assert.equal(f.puts(), 1);
});
