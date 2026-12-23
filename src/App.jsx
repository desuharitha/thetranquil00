import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from './components/Icon.jsx';
import { PlaylistArt } from './components/Media.jsx';
import { PlaybackBar, ExpandedPlayer } from './components/Player.jsx';
import { Home } from './screens/Home.jsx';
import { Browse } from './screens/Browse.jsx';
import { PlaylistsIndex, PlaylistScreen } from './screens/Playlists.jsx';
import { PlayerProvider, usePlayer } from './player/PlayerContext.jsx';
import { LibraryProvider, useLibrary } from './state/LibraryContext.jsx';
import { getMediaService } from './services/mediaService.js';
import { AccountProvider, useAccount } from './state/AccountContext.jsx';
import { LibraryGroups } from './screens/LibraryGroups.jsx';
import { CatalogProvider, useCatalog } from './state/CatalogContext.jsx';
import { resolveTrackTags } from './services/libraryGroups.js';
import { PlayCountsProvider, usePlayCounts } from './state/PlayCountsContext.jsx';
import { Upload } from './screens/Upload.jsx';
import { SongLifecycleProvider, useSongLifecycle } from './state/SongLifecycleContext.jsx';
import { isArchived } from './services/songLifecycle.js';

/* Hash routing keeps GitHub Pages happy under /thetranquil00/ with no server rewrites.
   Format: #/name[/arg][?q=..&type=..] */
const ROUTES = ['home', 'library', 'videos', 'favorites', 'playlists', 'playlist', 'album', 'language', 'category', 'upload'];
const parse = () => {
  const [path, qs = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [name, arg] = path.split('/');
  return { name: ROUTES.includes(name) ? name : 'home', arg: arg ? decodeURIComponent(arg) : undefined, ...Object.fromEntries(new URLSearchParams(qs)) };
};
const toHash = ({ name, arg, q, type }) => {
  const qs = new URLSearchParams(Object.entries({ q, type }).filter(([, v]) => v)).toString();
  return `#/${name === 'home' ? '' : name}${arg ? `/${encodeURIComponent(arg)}` : ''}${qs ? `?${qs}` : ''}`;
};
const NAV = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'library', label: 'Library', icon: 'library', match: ['library', 'album', 'language', 'category'] },
  { key: 'videos', label: 'Videos', icon: 'video' },
  { key: 'favorites', label: 'Favorites', icon: 'heart' },
  { key: 'playlists', label: 'Playlists', icon: 'playlist', match: ['playlists', 'playlist'] },
];
const BROWSE = ['library', 'videos', 'favorites'];

function Logo() {
  return (
    <a className="logo" href="#/" aria-label="TheTranquil00 — Tranquils Sound Cave, home">
      <span className="logo-mark" aria-hidden="true"><span /></span>
      <span className="logo-text"><strong>TheTranquil00</strong><small>Tranquils Sound Cave</small></span>
    </a>
  );
}

function AccountControls() {
  const account = useAccount();
  const library = useLibrary();
  const catalog = useCatalog();
  const plays = usePlayCounts();
  return <div className="account-controls">
    {account.configured && <button className="btn btn-ghost" disabled={account.loading || account.busy || library.pendingChanges}
      onClick={account.changeAccount}>
      {account.loading || account.busy ? 'Please wait…' : account.user ? 'Sign out' : 'Sign in with Google'}
    </button>}
    {account.user && <span className="muted">{account.user.displayName || 'Your account'}</span>}
    {catalog.isOwner && <a className="btn btn-ghost" href="#/upload">Upload a song</a>}
    <span className="muted" role="status">{library.libraryLoading ? 'Loading your library…' :
      library.syncing ? 'Saving…' : account.user ? 'Personal library' : 'Saved on this browser'}</span>
    {(account.error || library.syncError) && <p role="alert" className="error">{account.error || library.syncError}</p>}
    {library.syncError && <button className="btn btn-ghost" onClick={library.retrySync}>Retry sync</button>}
    {catalog.isOwner && catalog.error && <p className="error" role="alert">{catalog.error}</p>}
    {plays.error && <p className="error" role="alert">{plays.error}
      {plays.canRetry && <button className="btn btn-ghost" onClick={plays.retry}>Retry count</button>}
    </p>}
  </div>;
}

function Shell() {
  const [route, setRoute] = useState(parse);
  const [base, setBase] = useState(null);
  const [error, setError] = useState('');
  const mainRef = useRef(null);
  const lib = useLibrary();
  const catalog = useCatalog();
  const lifecycle = useSongLifecycle();
  const { current } = usePlayer();

  const navigate = useCallback((r, { replace = false } = {}) => {
    const h = toHash(r);
    if (replace) { history.replaceState(null, '', h); setRoute(parse()); } else location.hash = h;
  }, []);

  useEffect(() => {
    const on = () => {
      setRoute(parse());
      mainRef.current?.scrollTo(0, 0);
      if (!document.activeElement?.matches('input[type=search]')) mainRef.current?.focus({ preventScroll: true });
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    const svc = getMediaService();
    Promise.all([svc.listMedia(), svc.listFolders(), svc.listPlaylists(), svc.getHomeSections()])
      .then(([media, folders, playlists, home]) => setBase({ media, folders, playlists, home, byId: Object.fromEntries(media.map((m) => [m.id, m])) }))
      .catch((e) => setError(e.message || 'Could not load the collection.'));
  }, []);

  useEffect(() => { if (current) lib.pushRecent(current.id); }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = useMemo(() => {
    if (!base) return null;
    const records = new Map(base.media.map(track => [track.id, track]));
    for (const [id, record] of Object.entries(catalog.metadata)) {
      if (record.uploaded && record.playbackUrl && !records.has(id)) {
        records.set(id, { ...record, id, sourceId: id, folderId: 'uploads', artworkUrl: null });
      }
    }
    const allMedia = [...records.values()].map(track => {
      const master = catalog.metadata[track.id] ?? {};
      const masterCategories = master.categories ?? track.categories ?? [];
      return { ...track, title: master.title ?? track.title, album: master.album ?? track.album, masterCategories,
        categories: resolveTrackTags(masterCategories, lib.trackCategories?.[track.id]) };
    });
    const media = lifecycle.ready ? allMedia.filter(track => !isArchived(lifecycle.lifecycle, track.id)) : [];
    return { ...base, media, allMedia, archivedById: Object.fromEntries(allMedia.filter(track => isArchived(lifecycle.lifecycle, track.id)).map(track => [track.id, track])),
      byId: Object.fromEntries(media.map(track => [track.id, track])),
      playlists: [...base.playlists, ...lib.playlists] };
  }, [base, lib.playlists, lib.trackCategories, catalog.metadata, lifecycle.ready, lifecycle.lifecycle]);
  const isOn = (n) => (n.match ?? [n.key]).includes(route.name);
  const onSearch = (v) => (BROWSE.includes(route.name) || ['album', 'language', 'category'].includes(route.name)
    ? navigate({ ...route, q: v || undefined }, { replace: true })
    : navigate({ name: 'library', q: v || undefined }));
  const openMobileSearch = () => {
    if (!BROWSE.includes(route.name)) navigate({ name: 'library' });
    setTimeout(() => document.getElementById('browse-search')?.focus(), 50);
  };

  return (
    <div className="app">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); mainRef.current?.focus(); }}>Skip to content</a>

      <aside className="sidebar" aria-label="Sidebar">
        <Logo />
        <nav className="side-nav" aria-label="Primary">
          {NAV.map((n) => (
            <a key={n.key} href={toHash({ name: n.key })} className={`nav-link ${isOn(n) ? 'is-on' : ''}`} aria-current={isOn(n) ? 'page' : undefined} title={n.label}>
              <Icon name={n.icon} size={22} /><span>{n.label}</span>
            </a>
          ))}
        </nav>
        <div className="side-lib">
          <div className="side-lib-head">
            <h2>Your playlists</h2>
            <button className="icon-btn" onClick={() => navigate({ name: 'playlist', arg: lib.createPlaylist() })} aria-label="Create playlist" title="Create playlist"><Icon name="plus" size={18} /></button>
          </div>
          <div className="side-list">
            {data?.playlists.map((p) => (
              <a key={p.id} href={toHash({ name: 'playlist', arg: p.id })} className={`side-pl ${route.name === 'playlist' && route.arg === p.id ? 'is-on' : ''}`}
                aria-current={route.name === 'playlist' && route.arg === p.id ? 'page' : undefined} title={p.title}>
                <PlaylistArt playlist={p} items={p.itemIds.map((i) => data.byId[i]).filter(Boolean)} size="sm" />
                <span><strong>{p.title}</strong><small>Playlist · {p.itemIds.length}</small></span>
              </a>
            ))}
          </div>
        </div>
      </aside>

      <main id="main" ref={mainRef} tabIndex={-1} className="main">
        <header className="topbar">
          <div className="topbar-mobile"><Logo /></div>
          <div className="history desk-only">
            <button className="arrow" onClick={() => history.back()} aria-label="Go back"><Icon name="chevronLeft" size={18} /></button>
            <button className="arrow" onClick={() => history.forward()} aria-label="Go forward"><Icon name="chevronRight" size={18} /></button>
          </div>
          <form className="search top-search" role="search" onSubmit={(e) => e.preventDefault()}>
            <Icon name="search" size={18} />
            <label htmlFor="top-search" className="sr-only">Search all recordings</label>
            <input id="top-search" type="search" placeholder="What do you want to hear?" value={BROWSE.includes(route.name) || ['album', 'language', 'category'].includes(route.name) ? route.q ?? '' : ''}
              onChange={(e) => onSearch(e.target.value)} autoComplete="off" />
          </form>
          <button className="icon-btn mobile-only" onClick={openMobileSearch} aria-label="Search"><Icon name="search" size={22} /></button>
        </header>

        <div className="content">
          <AccountControls />
          {error && <p role="alert" className="error">{error}</p>}
          {lifecycle.error && <p role="alert" className="error">{lifecycle.error}</p>}
          {!data && !error && <div className="loading" role="status">Loading collection…</div>}
          {data && route.name === 'home' && <Home data={data} />}
          {data && BROWSE.includes(route.name) && <Browse data={data} route={route} navigate={navigate} mode={route.name} />}
          {data && route.name === 'playlists' && <PlaylistsIndex data={data} navigate={navigate} />}
          {data && route.name === 'playlist' && <PlaylistScreen data={data} id={route.arg} navigate={navigate} />}
          {data && ['album', 'language', 'category'].includes(route.name) && <LibraryGroups data={data} kind={route.name} route={route} />}
          {route.name === 'upload' && <Upload tracks={data?.allMedia ?? []} />}
        </div>
      </main>

      <PlaybackBar />

      <nav className="tabbar" aria-label="Primary mobile">
        {NAV.map((n) => (
          <a key={n.key} href={toHash({ name: n.key })} className={isOn(n) ? 'is-on' : ''} aria-current={isOn(n) ? 'page' : undefined}>
            <Icon name={n.icon} size={22} filled={n.icon === 'heart' && isOn(n)} /><span>{n.label}</span>
          </a>
        ))}
      </nav>
      <ExpandedPlayer />
    </div>
  );
}

export default function App() {
  return <AccountProvider><CatalogProvider><LibraryProvider><PlayCountsProvider><SongLifecycleProvider><PlayerProvider><Shell /></PlayerProvider></SongLifecycleProvider></PlayCountsProvider></LibraryProvider></CatalogProvider></AccountProvider>;
}
