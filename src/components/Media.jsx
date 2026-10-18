import Icon from './Icon.jsx';
import { usePlayer } from '../player/PlayerContext.jsx';

export const fmt = (s = 0) => {
  s = Math.floor(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};

const hash = (str) => [...str].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Placeholder artwork: uses artworkUrl when provided, else a deterministic gradient. */
export function Artwork({ item, hue, label, size = 'md', className = '' }) {
  if (item?.artworkUrl) return <img className={`art art-${size} ${className}`} src={item.artworkUrl} alt="" loading="lazy" />;
  const h = hue ?? (item ? 220 + (hash(item.id) % 90) : 250);
  const style = { '--h': h, '--h2': (h + 40) % 360 };
  const type = item?.mediaType;
  return (
    <div className={`art art-${size} ${className}`} style={style} aria-hidden="true">
      {label ? <span className="art-label">{label}</span> : <Icon name={type === 'video' ? 'video' : 'music'} size={size === 'xl' ? 64 : size === 'sm' ? 18 : 30} />}
    </div>
  );
}

export function MediaCard({ item, context, progress, subtitle }) {
  const { playItem, current, playing } = usePlayer();
  const isCurrent = current?.id === item.id;
  return (
    <article className={`card ${isCurrent ? 'is-current' : ''}`}>
      <button className="card-hit" onClick={() => playItem(item, context)}
        aria-label={`Play ${item.title}, ${item.mediaType}, ${fmt(item.duration)}`}>
        <div className="card-art-wrap">
          <Artwork item={item} />
          <span className="card-play"><Icon name={isCurrent && playing ? 'pause' : 'play'} size={20} /></span>
          <span className="chip">{item.mediaType === 'video' ? 'Video' : 'Audio'}</span>
          {progress != null && <span className="card-progress"><span style={{ width: `${progress * 100}%` }} /></span>}
        </div>
        <h3 className="card-title">{item.title}</h3>
        <p className="card-sub">{subtitle ?? `${item.artist} · ${fmt(item.duration)}`}</p>
      </button>
    </article>
  );
}

export function CollectionCard({ folder, count, onOpen }) {
  return (
    <article className="card">
      <button className="card-hit" onClick={onOpen} aria-label={`Open ${folder.name}, ${count} recordings`}>
        <div className="card-art-wrap"><Artwork hue={folder.hue} label={folder.name.split(' ').map((w) => w[0]).join('')} /></div>
        <h3 className="card-title">{folder.name}</h3>
        <p className="card-sub">{count} recordings</p>
      </button>
    </article>
  );
}

export function Shelf({ title, action, children }) {
  return (
    <section className="shelf" aria-label={title}>
      <div className="shelf-head"><h2>{title}</h2>{action}</div>
      <div className="shelf-row">{children}</div>
    </section>
  );
}

export function TrackList({ items, context }) {
  const { playItem, current, playing } = usePlayer();
  return (
    <ol className="tracklist">
      {items.map((t, i) => {
        const cur = current?.id === t.id;
        return (
          <li key={t.id} className={cur ? 'is-current' : ''}>
            <button className="track-row" onClick={() => playItem(t, context ?? items)} aria-current={cur ? 'true' : undefined}
              aria-label={`Play ${t.title}`}>
              <span className="track-num">{cur && playing ? <span className="eq" aria-hidden="true"><i /><i /><i /></span> : i + 1}</span>
              <Artwork item={t} size="sm" />
              <span className="track-meta"><strong>{t.title}</strong><small>{t.artist} · {t.mediaType === 'video' ? 'Video' : 'Audio'}</small></span>
              <span className="track-dur">{fmt(t.duration)}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function SeekBar({ value, max, onSeek, label = 'Seek', compact = false }) {
  const pct = max ? (value / max) * 100 : 0;
  return (
    <input type="range" className={`seek ${compact ? 'seek-compact' : ''}`} min={0} max={max || 0} step={1} value={value}
      onChange={(e) => onSeek(Number(e.target.value))} aria-label={label}
      aria-valuetext={`${fmt(value)} of ${fmt(max)}`} style={{ '--pct': `${pct}%` }} disabled={!max} />
  );
}
