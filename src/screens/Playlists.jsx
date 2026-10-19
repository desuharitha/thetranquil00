import Icon from '../components/Icon.jsx';
import { CollectionCard, PlaylistArt, TrackList, fmt } from '../components/Media.jsx';
import { usePlayer } from '../player/PlayerContext.jsx';
import { useLibrary } from '../state/LibraryContext.jsx';

export function PlaylistsIndex({ data, navigate }) {
  const { playlists, byId } = data;
  const lib = useLibrary();
  return (
    <div>
      <header className="page-head">
        <div><h1>Playlists</h1><p className="muted">{playlists.length} playlists</p></div>
        <button className="btn btn-primary" onClick={() => navigate({ name: 'playlist', arg: lib.createPlaylist() })}><Icon name="plus" size={18} /> New playlist</button>
      </header>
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
  const pl = playlists.find((p) => p.id === id);
  if (!pl) return <div className="empty"><h1>Playlist not found</h1><a className="btn btn-ghost" href="#/playlists">All playlists</a></div>;
  const items = pl.itemIds.map((i) => byId[i]).filter(Boolean);
  const total = items.reduce((a, m) => a + m.duration, 0);
  const folderName = (fid) => folders.find((f) => f.id === fid)?.name ?? '';

  return (
    <div>
      <header className="pl-head" style={{ '--h': pl.hue }}>
        <PlaylistArt playlist={pl} items={items} size="lg" />
        <div className="pl-info">
          <p className="eyebrow">{pl.custom ? 'Your playlist' : 'Playlist'}</p>
          {pl.custom
            ? <input className="pl-title-input" value={pl.title} onChange={(e) => lib.renamePlaylist(pl.id, e.target.value)} aria-label="Playlist name" maxLength={60} />
            : <h1>{pl.title}</h1>}
          {pl.description && <p className="muted">{pl.description}</p>}
          <p className="pl-stats">Tranquil · {items.length} {items.length === 1 ? 'item' : 'items'}{items.length ? `, ${fmt(total)}` : ''}</p>
        </div>
      </header>
      <div className="pl-actions">
        <button className="play-btn play-btn-lg" disabled={!items.length} onClick={() => { setShuffle(false); playQueue(items); }} aria-label={`Play ${pl.title}`}><Icon name="play" size={26} /></button>
        <button className="icon-btn" disabled={!items.length} onClick={() => { setShuffle(true); playQueue(items, Math.floor(Math.random() * items.length)); }} aria-label="Shuffle play"><Icon name="shuffle" size={24} /></button>
        {pl.custom && (
          <button className="icon-btn" onClick={() => { lib.deletePlaylist(pl.id); navigate({ name: 'playlists' }); }} aria-label="Delete playlist"><Icon name="trash" size={22} /></button>
        )}
      </div>
      {items.length ? (
        <TrackList items={items} folderName={folderName} onRemove={pl.custom ? (mid) => lib.removeFromPlaylist(pl.id, mid) : undefined} />
      ) : (
        <div className="empty">
          <Icon name="playlist" size={40} />
          <h2>This playlist is empty</h2>
          <p className="muted">Use the <strong>+</strong> button on any recording to add it here.</p>
          <a className="btn btn-ghost" href="#/library">Browse library</a>
        </div>
      )}
    </div>
  );
}
