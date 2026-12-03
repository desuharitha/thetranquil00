import { useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { MediaCard, TrackList, useIncremental } from '../components/Media.jsx';
import { usePlayer } from '../player/PlayerContext.jsx';
import { useLibrary } from '../state/LibraryContext.jsx';
import { PlaylistsIndex } from './Playlists.jsx';
import { LibraryGroups } from './LibraryGroups.jsx';

const SORTS = {
  date: { label: 'Recently added', fn: (a, b) => (b.addedAt ?? '').localeCompare(a.addedAt ?? '') },
  name: { label: 'Name', fn: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }) },
  duration: { label: 'Duration', fn: (a, b) => b.duration - a.duration },
};

function usePersisted(key, initial) {
  const [v, setV] = useState(() => { try { return localStorage.getItem(key) ?? initial; } catch { return initial; } });
  useEffect(() => { try { localStorage.setItem(key, v); } catch { /* ignore */ } }, [key, v]);
  return [v, setV];
}

/**
 * One browsing surface for Library, Videos and Favorites.
 * The search query lives in the URL (route.q) so the top-bar search and the
 * in-page search (mobile) stay in sync.
 */
export function Browse({ data, route, navigate, mode }) {
  const { media, folders, byId } = data;
  const lib = useLibrary();
  const { playQueue, setShuffle } = usePlayer();
  const [type, setType] = useState(route.type ?? 'all');
  const [sort, setSort] = usePersisted('tt00.sort', 'date');
  const [view, setView] = usePersisted('tt00.view', 'grid');
  useEffect(() => setType(route.type ?? 'all'), [route.type, mode]);

  const q = route.q ?? '';
  const collection = route.arg ?? 'all';
  const folderMap = useMemo(() => Object.fromEntries(folders.map((f) => [f.id, f])), [folders]);
  const folderName = (id) => folderMap[id]?.name ?? '';

  const base = useMemo(() => {
    const ids = (list) => list.map((id) => byId[id]).filter(Boolean);
    if (mode === 'favorites') return ids(lib.favorites);
    const pool = mode === 'videos' ? media.filter((m) => m.mediaType === 'video') : media;
    if (collection === 'recent') return ids(lib.recent);
    if (collection === 'favorites') return ids(lib.favorites);
    if (collection !== 'all') return pool.filter((m) => m.folderId === collection);
    return pool;
  }, [mode, media, byId, lib.favorites, lib.recent, collection]);

  const items = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = base.filter((m) => (mode === 'videos' || type === 'all' || m.mediaType === type)
      && (!term || m.title.toLowerCase().includes(term) || folderMap[m.folderId]?.name.toLowerCase().includes(term)));
    return collection === 'recent' && sort === 'date' ? list : [...list].sort(SORTS[sort].fn);
  }, [base, q, type, sort, mode, collection, folderMap]);

  const { visible, sentinel, more, showMore, remaining } = useIncremental(items);
  const setQ = (v) => navigate({ ...route, q: v || undefined }, { replace: true });
  const go = (arg) => navigate({ name: route.name, arg: arg === 'all' ? undefined : arg, q: route.q, type: type === 'all' ? undefined : type });

  const title = mode === 'videos' ? 'Videos' : mode === 'favorites' ? 'Favorites' : 'Your Library';
  const pills = mode === 'favorites' ? [] : [
    { id: 'all', label: 'All' },
    ...(mode === 'library' ? [{ id: 'recent', label: 'Recently played' }, { id: 'favorites', label: 'Favorites' }] : []),
    ...folders.filter((f) => mode !== 'videos' || f.mediaType === 'video').map((f) => ({ id: f.id, label: f.name, folder: true })),
  ];
  const active = folderMap[collection]?.name ?? pills.find((p) => p.id === collection)?.label;
  const showPlaylists = mode === 'library' && collection === 'all' && (type === 'all' || type === 'playlists');
  const matchingPlaylists = data.playlists.filter(playlist => playlist.title.toLowerCase().includes(q.trim().toLowerCase()));
  const groupKind = { albums: 'album', languages: 'language', categories: 'category' }[type];
  const showRecordings = !groupKind && type !== 'playlists';

  return (
    <div className="browse">
      <header className="page-head">
        <div>
          <h1>{title}</h1>
          <p className="muted" aria-live="polite">{groupKind ? `${media.length} recordings` : type === 'playlists'
            ? `${matchingPlaylists.length} playlists`
            : `${items.length.toLocaleString()} ${items.length === 1 ? 'recording' : 'recordings'}`}{collection !== 'all' && active ? ` in ${active}` : ''}{q ? ` matching “${q}”` : ''}</p>
        </div>
        {showRecordings && <div className="page-actions">
          <button className="play-btn play-btn-lg" disabled={!items.length} onClick={() => { setShuffle(false); playQueue(items); }} aria-label={`Play all ${items.length}`}><Icon name="play" size={24} /></button>
          <button className="icon-btn" disabled={!items.length} onClick={() => { setShuffle(true); playQueue(items, Math.floor(Math.random() * items.length)); }} aria-label="Shuffle play"><Icon name="shuffle" size={22} /></button>
        </div>}
      </header>

      <div className="toolbar">
        <label className="search browse-search">
          <Icon name="search" size={18} />
          <span className="sr-only">Search {title}</span>
          <input id="browse-search" type="search" placeholder={`Search ${title.toLowerCase()}`} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        {mode !== 'videos' && (
          <div className="segmented library-filters" role="radiogroup" aria-label="Library filter">
            {(mode === 'library' ? ['all', 'audio', 'video', 'playlists', 'albums', 'languages', 'categories'] : ['all', 'audio', 'video']).map((t) => (
              <button key={t} role="radio" aria-checked={type === t} className={type === t ? 'is-on' : ''} onClick={() => {
                navigate({ name: route.name, type: t === 'all' ? undefined : t, q: route.q });
              }}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        )}
        {showRecordings && <div className="toolbar-end">
          <label className="select"><span className="sr-only">Sort by</span>
            <select id="browse-sort" value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </select>
          </label>
          <div className="segmented segmented-icons" role="radiogroup" aria-label="View">
            <button role="radio" aria-checked={view === 'grid'} className={view === 'grid' ? 'is-on' : ''} onClick={() => setView('grid')} aria-label="Grid view"><Icon name="grid" size={18} /></button>
            <button role="radio" aria-checked={view === 'list'} className={view === 'list' ? 'is-on' : ''} onClick={() => setView('list')} aria-label="List view"><Icon name="list" size={18} /></button>
          </div>
        </div>}
      </div>

      {showRecordings && pills.length > 0 && (
        <div className="pills pills-scroll" role="group" aria-label="Collections">
          {pills.map((p) => (
            <button key={p.id} className={`pill ${collection === p.id ? 'is-on' : ''}`} aria-pressed={collection === p.id} onClick={() => go(p.id)}>
              {p.folder && <Icon name="folder" size={14} />} {p.label}
            </button>
          ))}
        </div>
      )}

      {showPlaylists && <PlaylistsIndex data={{ ...data, playlists: matchingPlaylists }} navigate={navigate} embedded />}
      {groupKind && <LibraryGroups data={data} kind={groupKind} route={{ q }} embedded />}
      {showRecordings && (items.length === 0 ? (
        <div className="empty">
          <Icon name={mode === 'favorites' || collection === 'favorites' ? 'heart' : 'search'} size={36} />
          {mode === 'favorites' || collection === 'favorites'
            ? <><h2>No favorites yet</h2><p className="muted">Tap the heart on any recording to save it here.</p><a className="btn btn-ghost" href="#/library">Browse library</a></>
            : collection === 'recent' && !q
              ? <><h2>Nothing played yet</h2><p className="muted">Recordings you play will appear here.</p></>
              : <><h2>No recordings found</h2><p className="muted">Try a different search, filter or collection.</p></>}
        </div>
      ) : view === 'grid' ? (
        <div className="grid">{visible.map((m) => <MediaCard key={m.id} item={m} context={items} />)}</div>
      ) : (
        <TrackList items={visible} context={items} folderName={folders.length ? folderName : undefined} />
      ))}
      {showRecordings && more && (
        <div className="more" ref={sentinel}>
          <button className="btn btn-ghost" onClick={showMore}>Show more ({remaining} remaining)</button>
        </div>
      )}
    </div>
  );
}
