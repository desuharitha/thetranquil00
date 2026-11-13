import { setMediaService } from './mediaService.js';

export function enableAudioPreview({ batch = false } = {}) {
  const assetPath = batch
    ? (import.meta.env.DEV ? '.media/Nirvana/' : 'library-test/')
    : (import.meta.env.DEV ? '.media/audio-preview/' : 'audio-preview/');
  const directory = new URL(import.meta.env.BASE_URL + assetPath, location.origin);
  const folder = { id: batch ? 'n-for-teat' : 'audio-preview', name: batch ? 'Nirvana' : 'Audio Preview', description: batch ? 'Alphabetical audio collection' : 'Three recordings', hue: 262, mediaType: 'audio' };
  let loading;
  const listMedia = () => loading ??= fetch(new URL('tracks.json', directory)).then(async response => {
    if (!response.ok) throw new Error('The audio catalog is unavailable.');
    return (await response.json()).map(({ id, title, artist = 'The_Tranquil', file, playbackUrl }) => ({
      id, title, artist, folderId: folder.id, mediaType: 'audio', duration: 0,
      artworkUrl: null, sourceId: id, playbackUrl: playbackUrl ?? new URL(file || id + '.m4a', directory).href,
    }));
  });
  setMediaService({
    listMedia,
    listFolders: async () => [folder],
    listPlaylists: async () => [],
    getPlaylist: async () => null,
    getHomeSections: async () => ({ recent: [], featured: (await listMedia()).map(track => track.id), continue: [] }),
    resolveStreamUrl: async item => item.playbackUrl ?? null,
  });
}
