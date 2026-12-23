import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { CollectionCard, PlaylistArt, TrackList, fmt } from '../components/Media.jsx';
import { usePlayer } from '../player/PlayerContext.jsx';
import { useLibrary } from '../state/LibraryContext.jsx';

function PlaylistTitle({ playlist, rename }) {
  const [title, setTitle] = useState(playlist.title);
  useEffect(() => setTitle(playlist.title), [playlist.title]);
  const save = () => {
    const next = title.trim() || playlist.title;
    setTitle(next);
    if (next !== playlist.title) rename(playlist.id, next);
  };
  return <input className="pl-title-input" value={title} onChange={event => setTitle(event.target.value)}
    onBlur={save} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}
    aria-label="Playlist name" maxLength={60} />;
}

export function PlaylistsIndex({ data, navigate, embedded = false }) {
  const { playlists, byId } = data;
  const lib = useLibrary();
  return (
    <div>
      <header className="page-head">
        <div>{embedded ? <h2>Playlists</h2> : <h1>Playlists</h1>}<p className="muted">{playlists.length} playlists</p></div>
        <button className="btn btn-primary" disabled={lib.libraryLoading} onClick={() => navigate({ name: 'playlist', arg: lib.createPlaylist() })}><Icon name="plus" size={18} /> New playlist</button>
      </header>
      {!playlists.length && <p className="muted">Create a playlist to collect your favorite recordings.</p>}
      <div className="grid">
        {playlists.map((pl) => (
          <CollectionCard key={pl.id} title={pl.title} subtitle={`${pl.custom ? 'Your playlist' : 'Playlist'} · ${pl.itemIds.length} items`} href={`#/playlist/${pl.id}`}
            art={<PlaylistArt playlist={pl} items={pl.itemIds.map((i) => byId[i]).filter(Boolean)} />} />
        ))}
      </div>
    </div>
  );
}

export function PlaylistScreen({ data, id, navigate }) {
  const { playlists, byId, folders } = data;
  const lib = useLibrary();
  const { playQueue, setShuffle } = usePlayer();
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');
  useEffect(() => { setAdding(false); setSearch(''); }, [id]);
  const pl = playlists.find((p) => p.id === id);
  if (!pl) return <div className="empty"><h1>Playlist not found</h1><a className="btn btn-ghost" href="#/playlists">All playlists</a></div>;
  const items = pl.itemIds.map((i) => byId[i]).filter(Boolean);
  const unavailable = pl.itemIds.map(i => data.archivedById?.[i]).filter(Boolean);
  const total = items.reduce((a, m) => a + m.duration, 0);
  const folderName = (fid) => folders.find((f) => f.id === fid)?.name ?? '';

  return (
    <div>
      <div className="playlist-tools">
        <a className="btn btn-ghost" href="#/playlists">All playlists</a>
        <button className="btn btn-primary" disabled={lib.libraryLoading}
          onClick={() => navigate({ name: 'playlist', arg: lib.createPlaylist() })}>
          <Icon name="plus" size={18} /> New playlist
        </button>
      </div>
      <header className="pl-head" style={{ '--h': pl.hue }}>
        <PlaylistArt playlist={pl} items={items} size="lg" />
        <div className="pl-info">
          <p className="eyebrow">{pl.custom ? 'Your playlist' : 'Playlist'}</p>
          {pl.custom
            ? <PlaylistTitle key={pl.id} playlist={pl} rename={lib.renamePlaylist} />
            : <h1>{pl.title}</h1>}
          {pl.description && <p className="muted">{pl.description}</p>}
          <p className="pl-stats">Tranquil · {items.length} {items.length === 1 ? 'item' : 'items'}{items.length ? `, ${fmt(total)}` : ''}{unavailable.length ? ` · ${unavailable.length} unavailable` : ''}</p>
        </div>
      </header>
      <div className="pl-actions">
        {pl.custom && <button className="btn btn-ghost" disabled={lib.libraryLoading}
          aria-expanded={adding} onClick={() => setAdding(value => !value)}>
          <Icon name="plus" size={18} /> {adding ? 'Done adding' : 'Add recordings'}
        </button>}
        <button className="play-btn play-btn-lg" disabled={!items.length} onClick={() => { setShuffle(false); playQueue(items); }} aria-label={`Play ${pl.title}`}><Icon name="play" size={26} /></button>
        <button className="icon-btn" disabled={!items.length} onClick={() => { setShuffle(true); playQueue(items, Math.floor(Math.random() * items.length)); }} aria-label="Shuffle play"><Icon name="shuffle" size={24} /></button>
        {pl.custom && (
          <button className="icon-btn" onClick={() => { lib.deletePlaylist(pl.id); navigate({ name: 'playlists' }); }} aria-label="Delete playlist"><Icon name="trash" size={22} /></button>
        )}
      </div>
      {adding && pl.custom && <section className="playlist-picker" aria-label="Add recordings">
        <label>Search recordings
          <input type="search" value={search} onChange={event => setSearch(event.target.value)} />
        </label>
        <ul>
          {data.media.filter(track => track.title.toLowerCase().includes(search.trim().toLowerCase())).map(track => {
            const added = pl.itemIds.includes(track.id);
            return <li key={track.id}>
              <span>{track.title}</span>
              <button className="btn btn-ghost" disabled={added || lib.libraryLoading}
                aria-label={added ? `Already added ${track.title}` : `Add ${track.title} to playlist`}
                onClick={() => lib.addToPlaylist(pl.id, track.id)}>{added ? 'Added' : 'Add'}</button>
            </li>;
          })}
        </ul>
      </section>}
      {items.length ? (
        <TrackList items={items} folderName={folderName} onRemove={pl.custom ? (mid) => lib.removeFromPlaylist(pl.id, mid) : undefined} />
      ) : (
        <div className="empty">
          <Icon name="playlist" size={40} />
          <h2>{unavailable.length ? 'No available recordings' : 'This playlist is empty'}</h2>
          <p className="muted">{unavailable.length ? 'Archived recordings remain linked to this playlist.' : <>Use the <strong>+</strong> button on any recording to add it here.</>}</p>
          <a className="btn btn-ghost" href="#/library">Browse library</a>
        </div>
      )}
      {unavailable.length > 0 && <section aria-label="Unavailable recordings"><h2>Unavailable recordings</h2>
        <p className="muted">These songs are in Obsolete. They return here automatically if restored.</p>
        <ul>{unavailable.map(track => <li key={track.id}>{track.title} · Unavailable</li>)}</ul>
      </section>}
    </div>
  );
}
