import { loadR2Catalog } from '../../r2-source.js';
/**
 * MediaService interface — the single seam between the UI and media infrastructure.
 *
 * Codex: implement this contract for Google Drive / R2 (e.g. wrapping ../../r2-source.js)
 * and register it with `setMediaService(impl)` before rendering. The UI never touches
 * provider URLs, keys or tokens directly.
 *
 * @typedef {import('./mediaTypes.js').MediaItem} MediaItem
 * @typedef {import('./mediaTypes.js').Folder} Folder
 * @typedef {import('./mediaTypes.js').Playlist} Playlist
 *
 * @typedef {Object} MediaService
 * @property {() => Promise<MediaItem[]>} listMedia
 * @property {() => Promise<Folder[]>} listFolders
 * @property {() => Promise<Playlist[]>} listPlaylists
 * @property {(id: string) => Promise<Playlist|null>} getPlaylist
 * @property {() => Promise<{recent: string[], featured: string[], continue: {id: string, position: number}[]}>} getHomeSections
 * @property {(item: MediaItem) => Promise<string|null>} resolveStreamUrl
 *   Returns a playable URL for <audio>/<video>, or null when no real source exists (mock mode).
 */

import { mockMedia, mockFolders, mockPlaylists, mockRecentIds, mockFeaturedIds, mockContinue } from '../data/mockCatalog.js';

/** @type {MediaService} */
export const mockMediaService = {
  listMedia: async () => mockMedia,
  listFolders: async () => mockFolders,
  listPlaylists: async () => mockPlaylists,
  getPlaylist: async (id) => mockPlaylists.find((p) => p.id === id) ?? null,
  getHomeSections: async () => ({ recent: mockRecentIds, featured: mockFeaturedIds, continue: mockContinue }),
  resolveStreamUrl: async () => null, // mock entries deliberately have no playable source
};

let samplePromise;
const samples = () => samplePromise ??= loadR2Catalog().then(tracks => tracks.map(t => ({
  id: t.id,
  title: t.name.replace(/\.[^.]+$/, ''),
  artist: 'Tranquil',
  folderId: 'r2-samples',
  artworkUrl: null,
  thumbnailUrl: null,
  mediaType: t.mimeType.startsWith('video/') ? 'video' : 'audio',
  duration: 0, // Loaded from the real media element, never guessed from file size.
  sourceId: t.id,
  sourceProvider: 'r2',
  playbackUrl: t.url,
})));
const folders = [{ id: 'r2-samples', name: 'Sound Cave Samples', description: 'Three real recordings', hue: 262 }];

/** @type {MediaService} */
export const r2MediaService = {
  listMedia: samples,
  listFolders: async () => folders,
  listPlaylists: async () => [],
  getPlaylist: async () => null,
  getHomeSections: async () => {
    const ids = (await samples()).map(t => t.id);
    return { recent: ids, featured: ids, continue: [] };
  },
  resolveStreamUrl: async item => item.playbackUrl ?? (await samples()).find(t => t.id === item.id)?.playbackUrl ?? null,
};
let active = r2MediaService;

/** @param {MediaService} impl */
export function setMediaService(impl) { active = impl; }
/** @returns {MediaService} */
export function getMediaService() { return active; }
