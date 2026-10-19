/**
 * Mock media catalog for UI development only.
 * Contains NO real media URLs, keys or tokens. `sourceId` values are fake.
 * Shape follows MediaItem in ../services/mediaTypes.js
 *
 * Scale mirrors the real Drive collection (361 files, mostly video) so the UI is
 * exercised at realistic volume. Generated items are deterministic (seeded PRNG).
 */

export const mockFolders = [
  { id: 'f-evening', name: 'Evening Ragas', description: 'Slow, meditative evening sessions', mediaType: 'audio', hue: 262 },
  { id: 'f-devotional', name: 'Devotional', description: 'Bhajans and devotional pieces', mediaType: 'audio', hue: 300 },
  { id: 'f-live', name: 'Live at the Cave', description: 'Recorded live performances', mediaType: 'video', hue: 224 },
  { id: 'f-rehearsals', name: 'Rehearsals', description: 'Behind-the-scenes practice recordings', mediaType: 'video', hue: 205 },
  { id: 'f-concerts', name: 'Concert Archive', description: 'Full-length concert recordings', mediaType: 'video', hue: 318 },
  { id: 'f-sessions', name: 'Studio Sessions', description: 'Filmed studio takes', mediaType: 'video', hue: 276 },
  { id: 'f-shorts', name: 'Shorts & Clips', description: 'Short moments and highlights', mediaType: 'video', hue: 190 },
];

const curated = [
  ['Moonlit Alaap', 'f-evening', 'audio', 412, '2025-11-02'],
  ['Still Waters', 'f-evening', 'audio', 298, '2025-10-14'],
  ['Dusk in Yaman', 'f-devotional', 'audio', 545, '2025-09-21'],
  ['Opening Night — Part 1', 'f-live', 'video', 1260, '2026-01-12'],
  ['Opening Night — Part 2', 'f-live', 'video', 1134, '2026-01-12'],
  ['Monsoon Concert', 'f-concerts', 'video', 2410, '2025-07-19'],
  ['Encore: Quiet Fire', 'f-live', 'video', 486, '2026-02-03'],
  ['Studio Warm-up', 'f-rehearsals', 'video', 732, '2026-03-01'],
  ['Tabla Run-through', 'f-rehearsals', 'video', 615, '2026-03-04'],
  ['Soundcheck Notes', 'f-shorts', 'video', 204, '2026-03-09'],
];

function prng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rand = prng(361);
const A = ['Quiet', 'Midnight', 'Velvet', 'Silver', 'Hidden', 'Slow', 'Golden', 'Distant', 'Echoing', 'Gentle', 'Deep', 'Amber', 'Violet', 'Hollow', 'Lunar'];
const B = ['River', 'Raga', 'Cave', 'Lantern', 'Monsoon', 'Horizon', 'Drift', 'Bloom', 'Tide', 'Ember', 'Mantra', 'Hymn', 'Rain', 'Temple', 'Breath'];
const SUFFIX = { 'f-live': ' (Live)', 'f-rehearsals': ' (Rehearsal)', 'f-concerts': '', 'f-sessions': ' (Session)', 'f-shorts': ' — Clip' };
const VIDEO_FOLDERS = ['f-live', 'f-rehearsals', 'f-concerts', 'f-sessions', 'f-shorts'];
const DUR = { 'f-shorts': [40, 240], 'f-concerts': [1500, 4200], default: [240, 1500] };

const seen = new Map();
const generated = Array.from({ length: 361 - curated.length - 1 }, () => {
  const folderId = VIDEO_FOLDERS[Math.floor(rand() * VIDEO_FOLDERS.length)];
  let base = `${A[Math.floor(rand() * A.length)]} ${B[Math.floor(rand() * B.length)]}`;
  const n = (seen.get(base) ?? 0) + 1; seen.set(base, n);
  if (n > 1) base += ` ${n}`;
  const [lo, hi] = DUR[folderId] ?? DUR.default;
  const d = new Date(Date.UTC(2023, 0, 1) + Math.floor(rand() * 1180) * 86400000);
  return [base + SUFFIX[folderId], folderId, 'video', Math.round(lo + rand() * (hi - lo)), d.toISOString().slice(0, 10)];
});
// Third audio file to match the real 3-audio / 358-video split
const raw = [...curated, ['Temple Bells', 'f-devotional', 'audio', 251, '2025-05-17'], ...generated];

export const mockMedia = raw.map(([title, folderId, mediaType, duration, addedAt], i) => ({
  id: `m-${String(i + 1).padStart(3, '0')}`,
  title,
  artist: 'Tranquil',
  folderId,
  artworkUrl: null, // null => gradient placeholder; real cover/thumbnail URLs go here
  thumbnailUrl: null,
  mediaType,
  duration,
  sourceId: `mock-${i + 1}`,
  sourceProvider: 'mock',
  addedAt,
}));

export const mockPlaylists = [
  { id: 'p-unwind', title: 'Unwind', description: 'Gentle pieces for the end of the day', itemIds: ['m-001', 'm-002', 'm-003', 'm-011', 'm-007'], hue: 262 },
  { id: 'p-live-best', title: 'Best of Live', description: 'Favourite stage moments', itemIds: ['m-004', 'm-006', 'm-007', 'm-005'], hue: 224 },
  { id: 'p-new', title: 'Empty Example', description: 'A playlist with nothing in it yet', itemIds: [], hue: 318 },
];

export const mockRecentIds = ['m-007', 'm-001', 'm-008', 'm-011', 'm-003', 'm-005', 'm-040', 'm-120'];
export const mockFeaturedIds = ['m-006', 'm-003', 'm-004', 'm-002', 'm-090', 'm-210'];
export const mockContinue = [
  { id: 'm-006', position: 1320 },
  { id: 'm-003', position: 210 },
  { id: 'm-008', position: 95 },
];
