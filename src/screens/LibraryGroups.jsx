import Icon from '../components/Icon.jsx';
import { CollectionCard, TrackList } from '../components/Media.jsx';
import { usePlayer } from '../player/PlayerContext.jsx';
import { groupRecordings } from '../services/libraryGroups.js';

const titles = { album: 'Albums', language: 'Languages', category: 'Categories' };

export function LibraryGroups({ data, kind, route, embedded = false }) {
  const { playQueue, setShuffle } = usePlayer();
  const groups = groupRecordings(data.media, kind);
  const selected = route.arg ? groups.find(group => group.title === route.arg) : null;
  const term = (route.q ?? '').trim().toLowerCase();
  const items = selected?.items.filter(track => track.title.toLowerCase().includes(term)) ?? [];
  const matchingGroups = groups.filter(group => group.title.toLowerCase().includes(term)
    || group.items.some(track => track.title.toLowerCase().includes(term)));
  return <section aria-label={titles[kind]}>
    {!embedded && <header className="page-head">
      <div>
        <a className="btn btn-ghost" href={`#/library?type=${kind === 'category' ? 'categories' : kind + 's'}`}>Back to {titles[kind].toLowerCase()}</a>
        <h1>{selected?.title ?? 'Collection not found'}</h1>
        {selected && <p className="muted">{items.length} recordings</p>}
      </div>
      {selected && <div className="page-actions">
        <button className="play-btn play-btn-lg" disabled={!items.length}
          aria-label={`Play ${selected.title}`} onClick={() => { setShuffle(false); playQueue(items); }}><Icon name="play" size={24} /></button>
        <button className="icon-btn" disabled={!items.length} aria-label={`Shuffle ${selected.title}`}
          onClick={() => { setShuffle(true); playQueue(items, Math.floor(Math.random() * items.length)); }}><Icon name="shuffle" size={22} /></button>
      </div>}
    </header>}
    {embedded ? <>
      <div className="grid">
        {matchingGroups.map(group => <CollectionCard key={group.title} title={group.title}
          subtitle={`${group.items.length} recordings`} hue={262}
          href={`#/${kind}/${encodeURIComponent(group.title)}`} />)}
      </div>
      {!matchingGroups.length && <p className="empty">No {titles[kind].toLowerCase()} found.</p>}
    </> : selected ? <TrackList items={items} context={items} /> : <p className="empty">Choose a collection from your library.</p>}
  </section>;
}
