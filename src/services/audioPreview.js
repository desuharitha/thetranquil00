import { setMediaService } from './mediaService.js';

export function enableAudioPreview({ batch = false } = {}) {
  const assetPath = batch
    ? (import.meta.env.DEV ? '.media/Nirvana/' : 'library-test/')
    : (import.meta.env.DEV ? '.media/audio-preview/' : 'audio-preview/');
  const directory = new URL(import.meta.env.BASE_URL + assetPath, location.origin);
  const folderId = batch ? 'n-for-teat' : 'audio-preview';
  const previewFolder = { id: 'audio-preview', name: 'Audio Preview', description: 'Three recordings', hue: 262, mediaType: 'audio' };
  let loading;
  const listMedia = () => loading ??= fetch(new URL('tracks.json', directory)).then(async response => {
    if (!response.ok) throw new Error('The audio catalog is unavailable.');
    return (await response.json()).map(({ id, title, artist = 'The_Tranquil', album, language, categories = [], file, playbackUrl }) => ({
      id, title, artist, album, language, categories, folderId, mediaType: 'audio', duration: 0,
      artworkUrl: null, sourceId: id, playbackUrl: playbackUrl ?? new URL(file || id + '.m4a', directory).href,
    }));
  });
  setMediaService({
    listMedia,
    listFolders: async () => batch ? [] : [previewFolder],
    listPlaylists: async () => [],
    getPlaylist: async () => null,
    getHomeSections: async () => ({ recent: [], featured: (await listMedia()).map(track => track.id), continue: [] }),
    resolveStreamUrl: async item => item.playbackUrl ?? null,
  });
}
