const MAX_BYTES = 25 * 1024 * 1024;

function field(value) {
  if (Array.isArray(value)) return { arrayValue: { values: value.map(field) } };
  if (typeof value === 'number') return { integerValue: String(value) };
  if (typeof value === 'boolean') return { booleanValue: value };
  return { stringValue: value };
}

export async function handleUpload(request, env, fetcher = fetch) {
  const origin = request.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map(value => value.trim());
  const headers = {
    'Access-Control-Allow-Origin': origin ?? '',
    'Access-Control-Allow-Methods': 'PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Upload-Metadata',
    'Access-Control-Max-Age': '600',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  const reply = (status, data) => Response.json(data, { status, headers });
  if (!origin || !allowed.includes(origin)) return reply(403, { error: 'This website is not allowed to upload.' });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'PUT') return reply(405, { error: 'Use PUT to upload audio.' });
  const id = new URL(request.url).pathname.match(/^\/uploads\/(upload_[a-f0-9]{32})$/)?.[1];
  if (!id) return reply(400, { error: 'Invalid upload ID.' });
  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return reply(401, { error: 'Sign in with an owner account.' });
  if (!env.MEDIA || !env.FIREBASE_PROJECT_ID || !env.R2_PUBLIC_BASE_URL) {
    return reply(503, { error: 'The upload service needs its bucket and project configuration.' });
  }
  const documents = 'https://firestore.googleapis.com/v1/projects/' + env.FIREBASE_PROJECT_ID + '/databases/(default)/documents';
  try {
    // Firestore validates the Firebase ID token and enforces the private owners rule.
    const owner = await fetcher(documents + '/settings/owners', {
      headers: { Authorization: authorization }, signal: AbortSignal.timeout(15000),
    });
    if (!owner.ok) {
      return reply(owner.status === 401 ? 401 : owner.status === 403 ? 403 : 503, {
        error: owner.status === 403 ? 'Only owner accounts can upload songs.' : 'Owner verification failed. Sign in again or retry.',
      });
    }
    let metadata;
    try {
      const raw = request.headers.get('X-Upload-Metadata') ?? '';
      if (raw.length > 12000) throw Error('Too large');
      metadata = JSON.parse(decodeURIComponent(raw));
    } catch { return reply(400, { error: 'Upload metadata is invalid.' }); }
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return reply(400, { error: 'Invalid upload metadata.' });
    const { title, album, categories, originalName, size, duration } = metadata;
    const extension = typeof originalName === 'string' ? originalName.match(/\.(mp3|m4a)$/i)?.[1].toLowerCase() : undefined;
    const mimeType = extension === 'mp3' ? 'audio/mpeg' : 'audio/mp4';
    if (!extension || typeof title !== 'string' || !title.trim() || title.length > 200
      || typeof album !== 'string' || album.length > 100
      || !Array.isArray(categories) || categories.length > 12
      || categories.some(tag => typeof tag !== 'string' || !tag.trim() || tag.length > 40)
      || originalName.length > 200 || !Number.isSafeInteger(size) || size < 1
      || typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0) {
      return reply(400, { error: 'Choose MP3/M4A audio and provide valid title, album and tags.' });
    }
    if (size > MAX_BYTES) return reply(413, { error: 'The maximum song size is 25 MiB.' });
    if (request.headers.get('Content-Type') !== mimeType) return reply(415, { error: 'Unsupported audio content type.' });
    if (Number(request.headers.get('Content-Length')) !== size) {
      return reply(411, { error: 'The upload must include its exact file length.' });
    }
    const publicBase = new URL(env.R2_PUBLIC_BASE_URL);
    if (publicBase.protocol !== 'https:') return reply(503, { error: 'Configure an HTTPS playback origin.' });
    const key = 'uploads/' + id + '.' + extension;
    const signatureBytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(metadata)));
    const signature = [...new Uint8Array(signatureBytes)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const matches = object => object?.size === size && object.customMetadata?.uploadSignature === signature;
    const existing = await env.MEDIA.head(key);
    if (existing && !matches(existing)) return reply(409, { error: 'This upload ID already belongs to a different file. Choose the file again.' });
    if (!existing) {
      const stored = await env.MEDIA.put(key, request.body, {
        onlyIf: new Headers({ 'If-None-Match': '*' }),
        httpMetadata: { contentType: mimeType },
        customMetadata: { uploadSignature: signature },
      });
      if (!stored && !matches(await env.MEDIA.head(key))) {
        return reply(409, { error: 'The upload already exists. Existing files were preserved.' });
      }
    }
    const recording = {
      id, title: title.trim(), album: album.trim(), categories: [...new Set(categories.map(tag => tag.trim()))],
      artist: 'The_Tranquil', originalName, size, duration, mediaType: 'audio', sourceProvider: 'r2',
      uploaded: true, objectKey: key,
      playbackUrl: publicBase.href.replace(/\/$/, '') + '/' + key,
    };
    const values = Object.fromEntries(Object.entries(recording).map(([name, value]) => [
      name, name === 'duration' ? { doubleValue: value } : field(value),
    ]));
    // A subfield PATCH preserves catalog entries added concurrently by other owners.
    const registered = await fetcher(documents + '/catalog/metadata?updateMask.fieldPaths=recordings.' + id, {
      method: 'PATCH',
      headers: { Authorization: authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { recordings: { mapValue: { fields: {
        [id]: { mapValue: { fields: values } },
      } } } } }),
      signal: AbortSignal.timeout(15000),
    });
    if (!registered.ok) return reply(503, {
      error: 'Audio reached R2, but catalog registration failed. Retry this same upload to finish.',
      uploaded: true, id,
    });
    return reply(200, { recording });
  } catch {
    return reply(503, { error: 'The upload service could not complete the request. Retry the same upload.' });
  }
}

export default { fetch: (request, env) => handleUpload(request, env) };
