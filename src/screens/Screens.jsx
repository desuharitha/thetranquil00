import { useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Artwork, CollectionCard, MediaCard, Shelf, TrackList, fmt } from '../components/Media.jsx';
import { usePlayer } from '../player/PlayerContext.jsx';

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

export function Home({ data, go }) {
  const { media, folders, home, byId } = data;
  const { playQueue } = usePlayer();
  const pick = (ids) => ids.map((id) => byId[id]).filter(Boolean);
  const recent = pick(home.recent), featured = pick(home.featured);
  const count = (f) => media.filter((m) => m.folderId === f.id).length;
  return (
    <>
      <section className="hero">
        <div className="hero-glow" aria-hidden="true" />
        <p className="eyebrow">{greeting()}</p>
        <h1>Welcome to the <span className="grad">Sound Cave</span></h1>
        <p className="hero-sub">Every recording by Tranquil, in one quiet space. Step inside. Tune out.</p>
        <div className="hero-actions">
          <button className="btn btn-primary" onClick={() => playQueue(featured)}><Icon name="play" size={18} /> Play featured</button>
          <button className="btn btn-ghost" onClick={() => go({ name: 'library' })}>Browse library</button>
        </div>
      </section>

      <Shelf title="Continue listening">
        {home.continue.map(({ id, position }) => byId[id] && (
          <MediaCard key={id} item={byId[id]} progress={position / byId[id].duration}
            subtitle={`${fmt(byId[id].duration - position)} left`} />
        ))}
      </Shelf>
      <Shelf title="Recently played">{recent.map((m) => <MediaCard key={m.id} item={m} context={recent} />)}</Shelf>
      <Shelf title="Featured recordings">{featured.map((m) => <MediaCard key={m.id} item={m} context={featured} />)}</Shelf>
      <Shelf title="Music collections">
        {folders.filter((f) => f.mediaType === 'audio').map((f) => <CollectionCard key={f.id} folder={f} count={count(f)} onOpen={() => go({ name: 'library', folder: f.id })} />)}
      </Shelf>
      <Shelf title="Video collections">
        {folders.filter((f) => f.mediaType === 'video').map((f) => <CollectionCard key={f.id} folder={f} count={count(f)} onOpen={() => go({ name: 'library', folder: f.id })} />)}
      </Shelf>
    </>
  );
}

export function Library({ data, folder: initialFolder }) {
  const { media, folders } = data;
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [sort, setSort] = useState('date');
  const [folder, setFolder] = useState(initialFolder ?? 'all');
  useEffect(() => setFolder(initialFolder ?? 'all'), [initialFolder]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return media
      .filter((m) => (type === 'all' || m.mediaType === type) && (folder === 'all' || m.folderId === folder) && (!term || m.title.toLowerCase().includes(term)))
      .sort((a, b) => (sort === 'title' ? a.title.localeCompare(b.title) : (b.addedAt ?? '').localeCompare(a.addedAt ?? '')));
  }, [media, q, type, sort, folder]);

  return (
    <>
      <header className="page-head">
        <h1>Library</h1>
        <p className="muted">{shown.length} of {media.length} recordings</p>
      </header>
      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={18} />
          <span className="sr-only">Search recordings</span>
          <input type="search" placeholder="Search recordings" value={q} onChange={(e) => setQ(e.target.value)} id="library-search" />
        </label>
        <div className="segmented" role="radiogroup" aria-label="Media type">
          {['all', 'audio', 'video'].map((t) => (
            <button key={t} role="radio" aria-checked={type === t} className={type === t ? 'is-on' : ''} onClick={() => setType(t)}>
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        <label className="select"><span className="sr-only">Sort by</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)} id="library-sort">
            <option value="date">Newest first</option><option value="title">Title A–Z</option>
          </select>
        </label>
      </div>
      <div className="pills" role="group" aria-label="Collections">
        <button className={`pill ${folder === 'all' ? 'is-on' : ''}`} aria-pressed={folder === 'all'} onClick={() => setFolder('all')}>All collections</button>
        {folders.map((f) => (
          <button key={f.id} className={`pill ${folder === f.id ? 'is-on' : ''}`} aria-pressed={folder === f.id} onClick={() => setFolder(f.id)}>
            <Icon name="folder" size={14} /> {f.name}
          </button>
        ))}
      </div>
      {shown.length ? (
        <div className="grid">{shown.map((m) => <MediaCard key={m.id} item={m} context={shown} />)}</div>
      ) : (
        <div className="empty"><Icon name="search" size={36} /><h2>No recordings found</h2><p className="muted">Try a different search or filter.</p></div>
      )}
    </>
  );
}

export function PlaylistScreen({ data, id, go }) {
  const { playlists, byId } = data;
  const { playQueue, toggleShuffle, shuffle } = usePlayer();
  const pl = playlists.find((p) => p.id === id);
  if (!pl) return <div className="empty"><h1>Playlist not found</h1></div>;
  const items = pl.itemIds.map((i) => byId[i]).filter(Boolean);
  const total = items.reduce((a, m) => a + m.duration, 0);
  return (
    <>
      <header className="pl-head" style={{ '--h': pl.hue }}>
        <Artwork hue={pl.hue} label={pl.title[0]} size="lg" />
        <div>
          <p className="eyebrow">Playlist</p>
          <h1>{pl.title}</h1>
          <p className="muted">{pl.description}</p>
          <p className="pl-stats">{items.length} {items.length === 1 ? 'track' : 'tracks'}{items.length ? ` · ${fmt(total)}` : ''}</p>
        </div>
      </header>
      <div className="pl-actions">
        <button className="play-btn play-btn-lg" disabled={!items.length} onClick={() => playQueue(items)} aria-label={`Play ${pl.title}`}><Icon name="play" size={26} /></button>
        <button className={`icon-btn ${shuffle ? 'is-on' : ''}`} disabled={!items.length} aria-pressed={shuffle}
          onClick={() => { if (!shuffle) toggleShuffle(); playQueue(items, Math.floor(Math.random() * items.length)); }} aria-label="Shuffle play">
          <Icon name="shuffle" size={24} />
        </button>
      </div>
      {items.length ? <TrackList items={items} /> : (
        <div className="empty">
          <Icon name="list" size={40} />
          <h2>This playlist is empty</h2>
          <p className="muted">Add recordings from your library to get started.</p>
          <button className="btn btn-ghost" onClick={() => go({ name: 'library' })}>Browse library</button>
        </div>
      )}
    </>
  );
}
