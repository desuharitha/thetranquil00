import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/**
 * User library state: favorites, recently played, custom playlists.
 * Persisted to localStorage (ids only — no media URLs). Codex may later back this
 * with a sync service; components only use the API exposed here.
 */
const KEY = 'tt00.library.v1';
const LibraryContext = createContext(null);

const load = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
};

export function LibraryProvider({ children }) {
  const [s, setS] = useState(() => ({ favorites: [], recent: [], playlists: [], ...load() }));

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
  }, [s]);

  const toggleFavorite = useCallback((id) => setS((x) => ({
    ...x, favorites: x.favorites.includes(id) ? x.favorites.filter((f) => f !== id) : [id, ...x.favorites],
  })), []);

  const pushRecent = useCallback((id) => setS((x) => (x.recent[0] === id ? x : { ...x, recent: [id, ...x.recent.filter((r) => r !== id)].slice(0, 50) })), []);

  const createPlaylist = useCallback((title) => {
    const id = `u-${Date.now().toString(36)}${Math.floor(Math.random() * 1e3)}`;
    setS((x) => ({
      ...x,
      playlists: [...x.playlists, { id, title: title || `My Playlist #${x.playlists.length + 1}`, description: '', itemIds: [], hue: 220 + Math.floor(Math.random() * 110), custom: true }],
    }));
    return id;
  }, []);

  const updatePlaylist = useCallback((pid, fn) => setS((x) => ({ ...x, playlists: x.playlists.map((p) => (p.id === pid ? fn(p) : p)) })), []);

  const api = useMemo(() => ({
    ...s,
    isFavorite: (id) => s.favorites.includes(id),
    toggleFavorite,
    pushRecent,
    createPlaylist,
    renamePlaylist: (pid, title) => updatePlaylist(pid, (p) => ({ ...p, title })),
    deletePlaylist: (pid) => setS((x) => ({ ...x, playlists: x.playlists.filter((p) => p.id !== pid) })),
    addToPlaylist: (pid, mid) => updatePlaylist(pid, (p) => (p.itemIds.includes(mid) ? p : { ...p, itemIds: [...p.itemIds, mid] })),
    removeFromPlaylist: (pid, mid) => updatePlaylist(pid, (p) => ({ ...p, itemIds: p.itemIds.filter((i) => i !== mid) })),
  }), [s, toggleFavorite, pushRecent, createPlaylist, updatePlaylist]);

  return <LibraryContext.Provider value={api}>{children}</LibraryContext.Provider>;
}

export const useLibrary = () => useContext(LibraryContext);
