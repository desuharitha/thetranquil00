import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';
import { usePlayer } from '../player/PlayerContext.jsx';
import { useLibrary } from '../state/LibraryContext.jsx';
import { CATEGORY_OPTIONS, normalizeCategories, resolveTrackTags } from '../services/libraryGroups.js';
import { useCatalog } from '../state/CatalogContext.jsx';
import { PlayTotal } from '../state/PlayCountsContext.jsx';

export const fmt = (s = 0) => {
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};
export const hasDuration = (seconds) => Number.isFinite(seconds) && seconds > 0;
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '');
const hash = (str) => [...str].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export const hueFor = (item) => 220 + (hash(item.id) % 110); // violet → magenta → blue band

/**
 * Square artwork. Uses artworkUrl (album cover), then thumbnailUrl (video thumbnail),
 * then a deterministic gradient placeholder. Failed images fall back gracefully.
 */
export function Artwork({ item, hue, label, size = 'md', className = '' }) {
  const src = item?.artworkUrl || item?.thumbnailUrl;
  const [failed, setFailed] = useState(null);
  const h = hue ?? (item ? hueFor(item) : 260);
  return (
    <div className={`art art-${size} ${className}`} style={{ '--h': h, '--h2': (h + 45) % 360 }} aria-hidden="true">
      {src && failed !== src
        ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(src)} />
        : label ? <span className="art-label">{label}</span>
          : <Icon name={item?.mediaType === 'video' ? 'video' : 'music'} size={size === 'xl' ? 64 : size === 'sm' ? 18 : 28} />}
    </div>
  );
}

/** 2×2 mosaic of the first four items, like streaming-app playlist covers. */
export function PlaylistArt({ playlist, items, size = 'md' }) {
  if (items.length >= 4) {
    return (
      <div className={`art art-${size} mosaic`} aria-hidden="true">
        {items.slice(0, 4).map((m) => <Artwork key={m.id} item={m} size="tile" />)}
      </div>
    );
  }
  return <Artwork hue={playlist.hue} label={playlist.title[0]} size={size} />;
}

export function FavButton({ id, className = '', size = 20 }) {
  const lib = useLibrary();
  const on = lib.isFavorite(id);
  return (
    <button className={`icon-btn fav ${on ? 'is-fav' : ''} ${className}`} onClick={(e) => { e.stopPropagation(); lib.toggleFavorite(id); }}
      aria-pressed={on} aria-label={on ? 'Remove from favorites' : 'Add to favorites'}>
      <Icon name="heart" size={size} filled={on} />
    </button>
  );
}

function CategoryEditor({ itemId, masterTags, onSaved }) {
  const lib = useLibrary();
  const [selected, setSelected] = useState(() => resolveTrackTags(masterTags, lib.trackCategories?.[itemId]));
  const [custom, setCustom] = useState('');
  const options = normalizeCategories([...CATEGORY_OPTIONS, ...selected]);
  return <form className="category-editor" onSubmit={event => {
    event.preventDefault();
    lib.setTrackCategories(itemId, normalizeCategories([...selected, ...custom.split(',')]).slice(0, 12));
    onSaved();
  }}>
    <fieldset disabled={lib.libraryLoading}>
      <legend>Your tags</legend>
      <p className="muted">Start with the master defaults. Your edits are private to your library.</p>
      <div className="category-options">
        {options.map(label => <label key={label}>
          <input type="checkbox" checked={selected.includes(label)} onChange={event => {
            setSelected(current => event.target.checked ? [...current, label] : current.filter(value => value !== label));
          }} /> {label}
        </label>)}
      </div>
      <label>Custom categories, separated by commas
        <input type="text" value={custom} maxLength={240} onChange={event => setCustom(event.target.value)} />
      </label>
      <button className="btn btn-ghost" type="submit">Save personal tags</button>
      <button className="btn btn-ghost" type="button" onClick={() => {
        lib.resetTrackCategories(itemId);
        onSaved();
      }}>Use master defaults</button>
    </fieldset>
  </form>;
}

function MasterEditor({ itemId, album, categories, onSaved }) {
  const catalog = useCatalog();
  const master = catalog.metadata[itemId];
  const [title, setTitle] = useState(master?.album ?? album ?? '');
  const [labels, setLabels] = useState((master?.categories ?? categories).join(', '));
  const [error, setError] = useState('');
  return <form className="category-editor" onSubmit={async event => {
    event.preventDefault();
    try {
      await catalog.saveRecording(itemId, { album: title.trim(), categories: normalizeCategories(labels.split(',')).slice(0, 12) });
      onSaved();
    } catch { setError('Master tags could not be saved. Check owner access and try again.'); }
  }}>
    <fieldset disabled={catalog.saving}>
      <legend>Master tags · Owner</legend>
      <p className="muted">These tags apply to this recording and are visible to everyone.</p>
      <label>Choose an existing album
        <select value={catalog.albumNames.includes(title) ? title : ''} onChange={event => {
          if (event.target.value) setTitle(event.target.value);
        }}>
          <option value="">Select an album</option>
          {catalog.albumNames.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <label>Album name<input type="text" value={title} maxLength={100} onChange={event => setTitle(event.target.value)} /></label>
      <label>Add an existing master tag
        <select value="" onChange={event => {
          if (event.target.value) setLabels(normalizeCategories([...labels.split(','), event.target.value]).slice(0, 12).join(', '));
        }}>
          <option value="">Select a tag</option>
          {catalog.tagNames.map(tag => <option key={tag} value={tag}
            disabled={normalizeCategories(labels.split(',')).includes(tag) || normalizeCategories(labels.split(',')).length >= 12}>{tag}</option>)}
        </select>
      </label>
      <label>Master tags, separated by commas
        <input type="text" value={labels} maxLength={480} onChange={event => setLabels(event.target.value)} />
      </label>
      <button className="btn btn-ghost" type="submit">{catalog.saving ? 'Saving…' : 'Save master tags'}</button>
      {error && <p role="alert">{error}</p>}
    </fieldset>
  </form>;
}

export function AddToPlaylist({ itemId, categories = [], masterCategories = categories, album, trackTitle }) {
  const lib = useLibrary();
  const catalog = useCatalog();
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const dialog = useRef(null);
  const titleId = useId();
  const sharedTags = catalog.metadata[itemId]?.categories ?? masterCategories;
  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    element.showModal();
    const onKey = event => {
      // The expanded player's document handler must not close the player.
      if (event.key === 'Escape') event.stopPropagation();
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      element.close();
      trigger.current?.focus({ preventScroll: true });
    };
  }, [open]);
  const add = pid => {
    lib.addToPlaylist(pid, itemId);
    setOpen(false);
  };
  return <>
    <div className="atp">
      <button ref={trigger} className="icon-btn" title="Add to playlist" disabled={lib.libraryLoading}
        aria-haspopup="dialog" aria-expanded={open} aria-label="Add to playlist"
        onClick={() => setOpen(true)}><Icon name="plus" /></button>
    </div>
    {open && createPortal(
      <dialog ref={dialog} className="playlist-dialog" aria-labelledby={titleId}
        onClose={() => setOpen(false)} onCancel={() => setOpen(false)}
        onClick={event => { if (event.target === dialog.current) setOpen(false); }}>
        <div className="playlist-dialog-body">
          <header>
            <h2 id={titleId}>Add to playlist</h2>
            <button className="icon-btn" aria-label="Close playlist picker" onClick={() => setOpen(false)}>×</button>
          </header>
          {trackTitle && <p><strong>{trackTitle}</strong></p>}
          <p className="muted">Master tags · {sharedTags.length ? sharedTags.join(', ') : 'No master tags yet'}</p>
          {catalog.isOwner && <MasterEditor itemId={itemId} album={album} categories={sharedTags} onSaved={() => setOpen(false)} />}
          {!lib.playlists.length && <p className="muted">Create your first playlist for this recording.</p>}
          {lib.playlists.map(playlist => (
            <button key={playlist.id} className="playlist-choice" disabled={lib.libraryLoading}
              onClick={() => add(playlist.id)}>
              <span>{playlist.title}</span>
              {playlist.itemIds.includes(itemId) && <Icon name="check" size={18} />}
            </button>
          ))}
          <button className="btn btn-primary" disabled={lib.libraryLoading}
            onClick={() => add(lib.createPlaylist())}><Icon name="plus" size={18} /> New playlist</button>
          <CategoryEditor itemId={itemId} masterTags={sharedTags} onSaved={() => setOpen(false)} />
        </div>
      </dialog>, document.body)}
  </>;
}

export function MediaCard({ item, context, progress, subtitle }) {
  const { playItem, current, playing, toggle } = usePlayer();
  const isCurrent = current?.id === item.id;
  return (
    <article className={`card ${isCurrent ? 'is-current' : ''}`}>
      <button className="card-hit" onClick={() => (isCurrent ? toggle() : playItem(item, context))}
        aria-label={`${isCurrent && playing ? 'Pause' : 'Play'} ${item.title}, ${item.mediaType}${hasDuration(item.duration) ? `, ${fmt(item.duration)}` : ''}`}>
        <div className="card-art-wrap">
          <Artwork item={item} />
          <span className="card-play" aria-hidden="true"><Icon name={isCurrent && playing ? 'pause' : 'play'} size={20} /></span>
          {item.mediaType === 'video' && hasDuration(item.duration) && <span className="chip">{fmt(item.duration)}</span>}
          {progress != null && <span className="card-progress"><span style={{ width: `${Math.min(1, progress) * 100}%` }} /></span>}
        </div>
        <h3 className="card-title">{item.title}</h3>
        <p className="card-sub">{subtitle ?? `${item.mediaType === 'video' ? 'Video' : 'Audio'} · ${item.artist}`}</p>
        <PlayTotal id={item.id} />
      </button>
      <FavButton id={item.id} className="card-fav" size={18} />
    </article>
  );
}

export function CollectionCard({ title, subtitle, hue, href, art }) {
  return (
    <article className="card">
      <a className="card-hit" href={href}>
        <div className="card-art-wrap">{art ?? <Artwork hue={hue} label={title.split(/\s+/).map((w) => w[0]).join('').slice(0, 3)} />}</div>
        <h3 className="card-title">{title}</h3>
        <p className="card-sub">{subtitle}</p>
      </a>
    </article>
  );
}

/** Horizontal shelf with prev/next arrows (desktop) and touch scrolling with snap (mobile). */
export function Shelf({ title, href, children }) {
  const row = useRef(null);
  const id = useId();
  const [edge, setEdge] = useState({ start: true, end: true });
  const update = useCallback(() => {
    const el = row.current; if (!el) return;
    setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);
  useEffect(() => {
    update();
    const ro = new ResizeObserver(update); ro.observe(row.current);
    return () => ro.disconnect();
  }, [update]);
  const by = (d) => row.current.scrollBy({ left: d * row.current.clientWidth * 0.85, behavior: 'smooth' });
  return (
    <section className="shelf" aria-labelledby={id}>
      <div className="shelf-head">
        <h2 id={id}>{href ? <a href={href}>{title}</a> : title}</h2>
        <div className="shelf-tools">
          {href && <a className="show-all" href={href}>Show all</a>}
          <button className="arrow" onClick={() => by(-1)} disabled={edge.start} aria-label={`Scroll ${title} back`}><Icon name="chevronLeft" size={18} /></button>
          <button className="arrow" onClick={() => by(1)} disabled={edge.end} aria-label={`Scroll ${title} forward`}><Icon name="chevronRight" size={18} /></button>
        </div>
      </div>
      <div className="shelf-row" ref={row} onScroll={update}>{children}</div>
    </section>
  );
}

export function TrackList({ items, context, folderName, onRemove }) {
  const { playItem, current, playing, toggle } = usePlayer();
  return (
    <div className="tl">
      <div className="tl-row tl-head" aria-hidden="true">
        <span className="tl-main"><span className="tl-num">#</span><span /><span>Title</span>{folderName && <span className="tl-col">Collection</span>}<span className="tl-date">Added</span></span>
        <span /><span className="tl-dur"><Icon name="clock" size={16} /></span><span />
      </div>
      <ol>
        {items.map((t, i) => {
          const cur = current?.id === t.id;
          return (
            <li key={t.id} className={`tl-row ${cur ? 'is-current' : ''}`}>
              <button className={`tl-main ${folderName ? 'with-col' : ''}`} onClick={() => (cur ? toggle() : playItem(t, context ?? items))}
                aria-current={cur ? 'true' : undefined} aria-label={`${cur && playing ? 'Pause' : 'Play'} ${t.title}`}>
                <span className="tl-num">
                  {cur && playing ? <span className="eq" aria-hidden="true"><i /><i /><i /></span> : <span className="n">{i + 1}</span>}
                  <span className="tl-hover"><Icon name={cur && playing ? 'pause' : 'play'} size={14} /></span>
                </span>
                <Artwork item={t} size="sm" />
                <span className="track-meta"><strong>{t.title}</strong><small>{t.mediaType === 'video' ? 'Video' : 'Audio'} · {t.artist} <PlayTotal id={t.id} /></small></span>
                {folderName && <span className="tl-col">{folderName(t.folderId)}</span>}
                <span className="tl-date">{fmtDate(t.addedAt)}</span>
              </button>
              <FavButton id={t.id} size={18} />
              <span className="tl-dur">{hasDuration(t.duration) ? fmt(t.duration) : ''}</span>
              {onRemove
                ? <button className="icon-btn" onClick={() => onRemove(t.id)} aria-label={`Remove ${t.title} from playlist`}><Icon name="trash" size={18} /></button>
                : <AddToPlaylist itemId={t.id} categories={t.categories} masterCategories={t.masterCategories} album={t.album} trackTitle={t.title} />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function SeekBar({ value, max, onSeek, label = 'Seek', compact = false, format = fmt }) {
  const pct = max ? (value / max) * 100 : 0;
  return (
    <input type="range" className={`seek ${compact ? 'seek-compact' : ''}`} min={0} max={max || 0} step={1} value={value}
      onChange={(e) => onSeek(Number(e.target.value))} aria-label={label}
      aria-valuetext={format === fmt ? `${fmt(value)} of ${fmt(max)}` : format(value)} style={{ '--pct': `${pct}%` }} disabled={!max} />
  );
}

/** Renders a long list in batches as the user scrolls — keeps 361+ items fast. */
export function useIncremental(list, step = 60) {
  const [n, setN] = useState(step);
  const sentinel = useRef(null);
  useEffect(() => setN(step), [list, step]);
  const more = n < list.length;
  useEffect(() => {
    const el = sentinel.current; if (!el || !more) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setN((x) => x + step); }, { rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [more, step, n]);
  return { visible: list.slice(0, n), sentinel, more, showMore: () => setN((x) => x + step), remaining: list.length - n };
}
