import { useEffect, useState } from 'react';
import Icon from './components/Icon.jsx';
import { Artwork } from './components/Media.jsx';
import { MiniPlayer, ExpandedPlayer } from './components/Player.jsx';
import { Home, Library, PlaylistScreen } from './screens/Screens.jsx';
import { PlayerProvider, usePlayer } from './player/PlayerContext.jsx';
import { getMediaService } from './services/mediaService.js';

/* Hash routing keeps GitHub Pages happy under /thetranquil00/ with no server rewrites. */
const parse = () => {
  const [name = 'home', arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (name === 'library') return { name, folder: arg };
  if (name === 'playlist') return { name, id: arg };
  return { name: 'home' };
};
const toHash = (r) => (r.name === 'home' ? '#/' : r.name === 'library' ? `#/library${r.folder ? '/' + r.folder : ''}` : `#/playlist/${r.id}`);

function Logo() {
  return (
    <a className="logo" href="#/" aria-label="TheTranquil00 home">
      <span className="logo-mark" aria-hidden="true"><span /></span>
      <span className="logo-text"><strong>TheTranquil00</strong><small>Tranquils Sound Cave</small></span>
    </a>
  );
}

function Shell() {
  const [route, setRoute] = useState(parse);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const { current } = usePlayer();

  useEffect(() => {
    const on = () => { setRoute(parse()); document.getElementById('main')?.focus({ preventScroll: true }); window.scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    const svc = getMediaService();
    Promise.all([svc.listMedia(), svc.listFolders(), svc.listPlaylists(), svc.getHomeSections()])
      .then(([media, folders, playlists, home]) => setData({ media, folders, playlists, home, byId: Object.fromEntries(media.map((m) => [m.id, m])) }))
      .catch((e) => setError(e.message || 'Could not load the collection.'));
  }, []);

  const go = (r) => { location.hash = toHash(r); };
  const nav = [
    { key: 'home', label: 'Home', icon: 'home', r: { name: 'home' } },
    { key: 'library', label: 'Library', icon: 'library', r: { name: 'library' } },
  ];

  return (
    <div className={`shell ${current ? 'has-player' : ''}`}>
      <a className="skip" href="#main">Skip to content</a>
      <aside className="sidebar" aria-label="Sidebar">
        <Logo />
        <nav aria-label="Primary">
          {nav.map((n) => (
            <a key={n.key} href={toHash(n.r)} className={`nav-link ${route.name === n.key ? 'is-on' : ''}`} aria-current={route.name === n.key ? 'page' : undefined}>
              <Icon name={n.icon} /> {n.label}
            </a>
          ))}
        </nav>
        <div className="side-section">
          <h2 className="side-title">Playlists</h2>
          {data?.playlists.map((p) => (
            <a key={p.id} href={toHash({ name: 'playlist', id: p.id })} className={`side-pl ${route.id === p.id ? 'is-on' : ''}`} aria-current={route.id === p.id ? 'page' : undefined}>
              <Artwork hue={p.hue} label={p.title[0]} size="sm" />
              <span><strong>{p.title}</strong><small>{p.itemIds.length} tracks</small></span>
            </a>
          ))}
        </div>
      </aside>

      <header className="topbar"><Logo /></header>

      <main id="main" tabIndex={-1} className="content">
        {error && <p role="alert" className="error">{error}</p>}
        {!data && !error && <div className="loading" role="status">Loading collection…</div>}
        {data && route.name === 'home' && <Home data={data} go={go} />}
        {data && route.name === 'library' && <Library data={data} folder={route.folder} />}
        {data && route.name === 'playlist' && <PlaylistScreen data={data} id={route.id} go={go} />}
        {data && route.name === 'home' && (
          <section className="shelf mobile-playlists" aria-label="Your playlists">
            <div className="shelf-head"><h2>Your playlists</h2></div>
            <div className="pl-chips">
              {data.playlists.map((p) => (
                <a key={p.id} href={toHash({ name: 'playlist', id: p.id })} className="pl-chip"><Artwork hue={p.hue} label={p.title[0]} size="sm" />{p.title}</a>
              ))}
            </div>
          </section>
        )}
      </main>

      <MiniPlayer />
      <nav className="tabbar" aria-label="Primary mobile">
        {nav.map((n) => (
          <a key={n.key} href={toHash(n.r)} className={route.name === n.key ? 'is-on' : ''} aria-current={route.name === n.key ? 'page' : undefined}>
            <Icon name={n.icon} size={22} /><span>{n.label}</span>
          </a>
        ))}
        <a href={toHash({ name: 'playlist', id: data?.playlists[0]?.id ?? '' })} className={route.name === 'playlist' ? 'is-on' : ''} aria-current={route.name === 'playlist' ? 'page' : undefined}>
          <Icon name="list" size={22} /><span>Playlists</span>
        </a>
      </nav>
      <ExpandedPlayer />
    </div>
  );
}

export default function App() {
  return <PlayerProvider><Shell /></PlayerProvider>;
}
