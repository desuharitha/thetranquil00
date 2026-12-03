import { createContext, useCallback, useContext, useMemo } from 'react';
import { useSyncedLibrary } from './useSyncedLibrary.js';

const LibraryContext = createContext(null);

export function LibraryProvider({ children }) {
  const { value: s, updateLibrary: setS, ...sync } = useSyncedLibrary();

  const toggleFavorite = useCallback((id) => setS((x) => ({
    ...x, favorites: x.favorites.includes(id) ? x.favorites.filter((f) => f !== id) : [id, ...x.favorites],
  })), [setS]);

  const pushRecent = useCallback((id) => setS((x) => (x.recent[0] === id ? x : { ...x, recent: [id, ...x.recent.filter((r) => r !== id)].slice(0, 50) })), [setS]);

  const createPlaylist = useCallback((title) => {
    const id = `u-${Date.now().toString(36)}${Math.floor(Math.random() * 1e3)}`;
    const hue = 220 + Math.floor(Math.random() * 110);
    setS((x) => ({
      ...x,
      playlists: [...x.playlists, { id, title: title || `My Playlist #${x.playlists.length + 1}`, description: '', itemIds: [], hue, custom: true }],
    }));
    return id;
  }, [setS]);

  const updatePlaylist = useCallback((pid, fn) => setS((x) => ({ ...x, playlists: x.playlists.map((p) => (p.id === pid ? fn(p) : p)) })), [setS]);

  const api = useMemo(() => ({
    ...s,
    ...sync,
    isFavorite: (id) => s.favorites.includes(id),
    toggleFavorite,
    pushRecent,
    createPlaylist,
    setTrackCategories: (id, categories) => setS(value => ({
      ...value, trackCategories: { ...value.trackCategories, [id]: { tags: categories } },
    })),
    resetTrackCategories: id => setS(value => {
      const trackCategories = { ...value.trackCategories };
      delete trackCategories[id];
      return { ...value, trackCategories };
    }),
    renamePlaylist: (pid, title) => updatePlaylist(pid, (p) => ({ ...p, title })),
    deletePlaylist: (pid) => setS((x) => ({ ...x, playlists: x.playlists.filter((p) => p.id !== pid) })),
    addToPlaylist: (pid, mid) => updatePlaylist(pid, (p) => (p.itemIds.includes(mid) ? p : { ...p, itemIds: [...p.itemIds, mid] })),
    removeFromPlaylist: (pid, mid) => updatePlaylist(pid, (p) => ({ ...p, itemIds: p.itemIds.filter((i) => i !== mid) })),
  }), [s, sync, setS, toggleFavorite, pushRecent, createPlaylist, updatePlaylist]);

  return <LibraryContext.Provider value={api}>{children}</LibraryContext.Provider>;
}

export const useLibrary = () => useContext(LibraryContext);
