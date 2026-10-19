/**
 * Media model shared across the UI. The project is plain JS, so types are JSDoc.
 *
 * @typedef {'audio'|'video'} MediaType
 * @typedef {'mock'|'google-drive'|'r2'} SourceProvider
 *
 * @typedef {Object} MediaItem
 * @property {string} id            Stable app-level id
 * @property {string} title
 * @property {string} artist
 * @property {string} folderId      Collection / Drive folder id
 * @property {string|null} artworkUrl  Album cover. null => UI renders gradient placeholder
 * @property {string|null} [thumbnailUrl] Video thumbnail, used when artworkUrl is null.
 *   Artwork is always displayed square (object-fit: cover), so any aspect ratio works.
 * @property {MediaType} mediaType
 * @property {number} duration      Seconds
 * @property {string} sourceId      Provider-specific id (Drive fileId, R2 object key...)
 * @property {SourceProvider} sourceProvider
 * @property {string} [addedAt]     ISO date, used for sorting
 *
 * @typedef {Object} Folder
 * @property {string} id
 * @property {string} name
 * @property {string} [description]
 * @property {MediaType} [mediaType]
 * @property {number} [hue]         Placeholder artwork hue
 *
 * @typedef {Object} Playlist
 * @property {string} id
 * @property {string} title
 * @property {string} [description]
 * @property {string[]} itemIds
 * @property {number} [hue]
 */

export const MEDIA_TYPES = /** @type {const} */ (['audio', 'video']);
