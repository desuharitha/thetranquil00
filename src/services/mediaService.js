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
  resolveStreamUrl: async () => null, // mock: player simulates progress
};

let active = mockMediaService;

/** @param {MediaService} impl */
export function setMediaService(impl) { active = impl; }
/** @returns {MediaService} */
export function getMediaService() { return active; }
