/**
 * Mock media catalog for UI development only.
 * Contains NO real media URLs, keys or tokens. `sourceId` values are fake.
 * Shape follows MediaItem in ../services/mediaTypes.js
 */

export const mockFolders = [
  { id: 'f-evening', name: 'Evening Ragas', description: 'Slow, meditative evening sessions', mediaType: 'audio', hue: 262 },
  { id: 'f-live', name: 'Live at the Cave', description: 'Recorded live performances', mediaType: 'video', hue: 224 },
  { id: 'f-devotional', name: 'Devotional', description: 'Bhajans and devotional pieces', mediaType: 'audio', hue: 288 },
  { id: 'f-rehearsals', name: 'Rehearsals', description: 'Behind-the-scenes practice recordings', mediaType: 'video', hue: 205 },
];

const raw = [
  ['Moonlit Alaap', 'f-evening', 'audio', 412, '2025-11-02'],
  ['Still Waters', 'f-evening', 'audio', 298, '2025-10-14'],
  ['Dusk in Yaman', 'f-evening', 'audio', 545, '2025-09-21'],
  ['Night Drone', 'f-evening', 'audio', 367, '2025-08-30'],
  ['Opening Night — Part 1', 'f-live', 'video', 1260, '2026-01-12'],
  ['Opening Night — Part 2', 'f-live', 'video', 1134, '2026-01-12'],
  ['Monsoon Concert', 'f-live', 'video', 2410, '2025-07-19'],
  ['Encore: Quiet Fire', 'f-live', 'video', 486, '2026-02-03'],
  ['Morning Prayer', 'f-devotional', 'audio', 322, '2025-12-25'],
  ['Lotus Bhajan', 'f-devotional', 'audio', 389, '2025-06-08'],
  ['Temple Bells', 'f-devotional', 'audio', 251, '2025-05-17'],
  ['Studio Warm-up', 'f-rehearsals', 'video', 732, '2026-03-01'],
  ['Tabla Run-through', 'f-rehearsals', 'video', 615, '2026-03-04'],
  ['Soundcheck Notes', 'f-rehearsals', 'video', 204, '2026-03-09'],
];

export const mockMedia = raw.map(([title, folderId, mediaType, duration, addedAt], i) => ({
  id: `m-${String(i + 1).padStart(3, '0')}`,
  title,
  artist: 'Tranquil',
  folderId,
  artworkUrl: null, // null => generated gradient placeholder artwork
  mediaType,
  duration,
  sourceId: `mock-${i + 1}`,
  sourceProvider: 'mock',
  addedAt,
}));

export const mockPlaylists = [
  { id: 'p-unwind', title: 'Unwind', description: 'Gentle pieces for the end of the day', itemIds: ['m-001', 'm-002', 'm-009', 'm-004', 'm-010'], hue: 250 },
  { id: 'p-live-best', title: 'Best of Live', description: 'Favourite stage moments', itemIds: ['m-005', 'm-007', 'm-008'], hue: 215 },
  { id: 'p-new', title: 'New Playlist', description: 'Nothing here yet', itemIds: [], hue: 275 },
];

export const mockRecentIds = ['m-008', 'm-001', 'm-012', 'm-009', 'm-003', 'm-006'];
export const mockFeaturedIds = ['m-007', 'm-003', 'm-005', 'm-010'];
export const mockContinue = [
  { id: 'm-007', position: 1320 },
  { id: 'm-003', position: 210 },
  { id: 'm-012', position: 95 },
];
