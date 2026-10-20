import { useMemo } from 'react';
import Icon from '../components/Icon.jsx';
import { Artwork, CollectionCard, FavButton, MediaCard, PlaylistArt, Shelf, fmt, hasDuration } from '../components/Media.jsx';
import { usePlayer } from '../player/PlayerContext.jsx';
import { useLibrary } from '../state/LibraryContext.jsx';

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const LIMIT = 16; // items per shelf; "Show all" leads to the full view

function QuickTile({ title, art, href, onPlay, active }) {
  const inner = <>{art}<span className="quick-title">{title}</span></>;
  return (
    <div className={`quick ${active ? 'is-current' : ''}`}>
      {href ? <a href={href} className="quick-hit">{inner}</a> : <button className="quick-hit" onClick={onPlay} aria-label={`Play ${title}`}>{inner}</button>}
      {onPlay && <span className="quick-play" aria-hidden="true"><Icon name="play" size={16} /></span>}
    </div>
  );
}

export function Home({ data }) {
  const { media, folders, home, byId, playlists } = data;
  const lib = useLibrary();
  const { playQueue, playItem, current } = usePlayer();
  const pick = (ids) => ids.map((id) => byId[id]).filter(Boolean);

  const recent = pick(lib.recent.length ? lib.recent : home.recent).slice(0, LIMIT);
  const featured = pick(home.featured);
  const favs = pick(lib.favorites);
  const counts = useMemo(() => media.reduce((m, x) => ((m[x.folderId] = (m[x.folderId] || 0) + 1), m), {}), [media]);
  const newest = useMemo(() => [...media].sort((a, b) => (b.addedAt ?? '').localeCompare(a.addedAt ?? '')).slice(0, LIMIT), [media]);
  const audio = useMemo(() => media.filter((m) => m.mediaType === 'audio'), [media]);
  const spot = featured[0];

  return (
    <div className="home">
      <header className="home-head">
        <h1>{greeting()}</h1>
        <div className="pills" role="group" aria-label="Browse by type">
          <a className="pill is-on" href="#/" aria-current="page">All</a>
          <a className="pill" href="#/library?type=audio">Music</a>
          <a className="pill" href="#/videos">Videos</a>
          <a className="pill" href="#/favorites">Favorites</a>
        </div>
      </header>

      <div className="quick-grid">
        <QuickTile title="Favorites" href="#/favorites" art={<Artwork hue={318} label="♥" size="sm" />} />
        {playlists.slice(0, 3).map((pl) => (
          <QuickTile key={pl.id} title={pl.title} href={`#/playlist/${pl.id}`} art={<PlaylistArt playlist={pl} items={pick(pl.itemIds)} size="sm" />} />
        ))}
        {recent.slice(0, 4).map((m) => (
          <QuickTile key={m.id} title={m.title} active={current?.id === m.id} onPlay={() => playItem(m, recent)} art={<Artwork item={m} size="sm" />} />
        ))}
      </div>

      {spot && (
        <section className="spotlight" aria-labelledby="spot-title">
          <div className="spot-glow" aria-hidden="true" />
          <Artwork item={spot} className="spot-art" />
          <div className="spot-body">
            <p className="eyebrow">Featured recording</p>
            <h2 id="spot-title">{spot.title}</h2>
            <p className="muted">{spot.artist} · {spot.mediaType === 'video' ? 'Video' : 'Audio'} · {fmt(spot.duration)}</p>
            <div className="spot-actions">
              <button className="btn btn-primary" onClick={() => playQueue(featured)}><Icon name="play" size={18} /> Play</button>
              <FavButton id={spot.id} size={22} />
            </div>
          </div>
        </section>
      )}

      <Shelf title="Continue listening">
        {home.continue.map(({ id, position }) => byId[id] && (
          <MediaCard key={id} item={byId[id]} progress={hasDuration(byId[id].duration) ? position / byId[id].duration : undefined} subtitle={hasDuration(byId[id].duration) ? `${fmt(byId[id].duration - position)} left` : undefined} />
        ))}
      </Shelf>
      <Shelf title="Recently played" href="#/library/recent">{recent.map((m) => <MediaCard key={m.id} item={m} context={recent} />)}</Shelf>
      <Shelf title="Featured recordings">{featured.map((m) => <MediaCard key={m.id} item={m} context={featured} />)}</Shelf>
      {favs.length > 0 && <Shelf title="Your favorites" href="#/favorites">{favs.slice(0, LIMIT).map((m) => <MediaCard key={m.id} item={m} context={favs} />)}</Shelf>}
      <Shelf title="Newly added" href="#/library">{newest.map((m) => <MediaCard key={m.id} item={m} context={newest} />)}</Shelf>
      <Shelf title="Music" href="#/library?type=audio">
        {audio.map((m) => <MediaCard key={m.id} item={m} context={audio} />)}
        {folders.filter((f) => f.mediaType === 'audio').map((f) => <CollectionCard key={f.id} title={f.name} subtitle={`Collection · ${counts[f.id] ?? 0}`} hue={f.hue} href={`#/library/${f.id}`} />)}
      </Shelf>
      <Shelf title="Video collections" href="#/videos">
        {folders.filter((f) => f.mediaType === 'video').map((f) => <CollectionCard key={f.id} title={f.name} subtitle={`${counts[f.id] ?? 0} videos`} hue={f.hue} href={`#/videos/${f.id}`} />)}
      </Shelf>
      <Shelf title="Your playlists" href="#/playlists">
        {playlists.map((pl) => (
          <CollectionCard key={pl.id} title={pl.title} subtitle={`Playlist · ${pl.itemIds.length}`} href={`#/playlist/${pl.id}`}
            art={<PlaylistArt playlist={pl} items={pick(pl.itemIds)} />} />
        ))}
      </Shelf>
    </div>
  );
}
