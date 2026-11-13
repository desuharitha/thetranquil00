import { setMediaService } from './mediaService.js';

export function enableAudioPreview() {
  const assetPath = import.meta.env.DEV ? '.media/audio-preview/' : 'audio-preview/';
  const directory = new URL(import.meta.env.BASE_URL + assetPath, location.origin);
  const folder = { id: 'audio-preview', name: 'Audio Preview', description: 'Three local recordings', hue: 262, mediaType: 'audio' };
  let loading;
  const listMedia = () => loading ??= fetch(new URL('tracks.json', directory)).then(async response => {
    if (!response.ok) throw new Error('Local audio preview files are unavailable.');
    return (await response.json()).map(({ id, title }) => ({
      id, title, artist: 'Tranquil', folderId: folder.id, mediaType: 'audio', duration: 0,
      artworkUrl: null, sourceId: id, playbackUrl: new URL(id + '.m4a', directory).href,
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
