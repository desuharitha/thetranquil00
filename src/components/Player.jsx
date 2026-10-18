import { useEffect, useRef } from 'react';
import Icon from './Icon.jsx';
import { Artwork, SeekBar, fmt } from './Media.jsx';
import { usePlayer } from '../player/PlayerContext.jsx';

function Transport({ big = false }) {
  const p = usePlayer();
  const s = big ? 26 : 18;
  return (
    <div className={`transport ${big ? 'transport-big' : ''}`}>
      {big && <button className={`icon-btn ${p.shuffle ? 'is-on' : ''}`} onClick={p.toggleShuffle} aria-pressed={p.shuffle} aria-label="Shuffle"><Icon name="shuffle" size={20} /></button>}
      <button className="icon-btn" onClick={p.previous} aria-label="Previous" disabled={!p.current}><Icon name="prev" size={s} /></button>
      <button className="play-btn" onClick={p.toggle} aria-label={p.playing ? 'Pause' : 'Play'} disabled={!p.current}>
        <Icon name={p.playing ? 'pause' : 'play'} size={big ? 30 : 20} />
      </button>
      <button className="icon-btn" onClick={p.next} aria-label="Next" disabled={!p.current}><Icon name="next" size={s} /></button>
      {big && (
        <button className={`icon-btn ${p.repeat !== 'off' ? 'is-on' : ''}`} onClick={p.cycleRepeat} aria-label={`Repeat: ${p.repeat}`}>
          <Icon name="repeat" size={20} />{p.repeat === 'one' && <span className="repeat-one">1</span>}
        </button>
      )}
    </div>
  );
}

export function MiniPlayer() {
  const p = usePlayer();
  if (!p.current) return null;
  const c = p.current;
  return (
    <section className="mini" aria-label="Now playing">
      <div className="mini-progress" aria-hidden="true"><span style={{ width: `${(p.position / c.duration) * 100}%` }} /></div>
      <button className="mini-info" onClick={() => p.setExpanded(true)} aria-label={`Open player: ${c.title}`}>
        <Artwork item={c} size="sm" />
        <span className="mini-text"><strong>{c.title}</strong><small>{c.artist}</small></span>
      </button>
      <div className="mini-center">
        <Transport />
        <div className="mini-seek">
          <span className="time">{fmt(p.position)}</span>
          <SeekBar value={p.position} max={c.duration} onSeek={p.seek} compact />
          <span className="time">{fmt(c.duration)}</span>
        </div>
      </div>
      <div className="mini-right">
        <button className="icon-btn" onClick={() => { p.setExpanded(true); p.setQueueOpen(true); }} aria-label="Open queue"><Icon name="queue" /></button>
        <button className="icon-btn" onClick={() => p.setExpanded(true)} aria-label="Expand player"><Icon name="expand" /></button>
      </div>
    </section>
  );
}

export function ExpandedPlayer() {
  const p = usePlayer();
  const ref = useRef(null);
  const c = p.current;

  useEffect(() => {
    if (!p.expanded) return undefined;
    const prevFocus = document.activeElement;
    ref.current?.querySelector('.collapse-btn')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') p.setExpanded(false);
      if (e.key === 'Tab' && ref.current) { // focus trap
        const f = ref.current.querySelectorAll('button:not([disabled]), input:not([disabled])');
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prevFocus?.focus?.(); };
  }, [p.expanded]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!p.expanded || !c) return null;
  const isVideo = c.mediaType === 'video';
  return (
    <div className="expanded" role="dialog" aria-modal="true" aria-label={`Player: ${c.title}`} ref={ref}
      style={{ '--h': 220 + (c.id.charCodeAt(c.id.length - 1) % 90) }}>
      <div className="expanded-bg" aria-hidden="true" />
      <header className="expanded-head">
        <button className="icon-btn collapse-btn" onClick={() => p.setExpanded(false)} aria-label="Collapse player"><Icon name="chevronDown" size={26} /></button>
        <span className="eyebrow">Now playing{isVideo ? ' · Video' : ''}</span>
        <button className={`icon-btn ${p.queueOpen ? 'is-on' : ''}`} onClick={() => p.setQueueOpen(!p.queueOpen)} aria-pressed={p.queueOpen} aria-label="Queue"><Icon name="queue" /></button>
      </header>

      <div className={`expanded-body ${p.queueOpen ? 'with-queue' : ''}`}>
        <div className="stage">
          {isVideo ? (
            /* Video display region. Codex: mount the real <video> element here. */
            <div className="video-region" data-media-slot="video">
              <Artwork item={c} size="xl" className="video-poster" />
              <span className="video-note">Video preview region</span>
            </div>
          ) : (
            <Artwork item={c} size="xl" className={`stage-art ${p.playing ? 'is-playing' : ''}`} />
          )}
          <div className="stage-meta">
            <h2>{c.title}</h2>
            <p>{c.artist}</p>
          </div>
          <div className="stage-seek">
            <SeekBar value={p.position} max={c.duration} onSeek={p.seek} />
            <div className="times"><span>{fmt(p.position)}</span><span>-{fmt(c.duration - p.position)}</span></div>
          </div>
          <Transport big />
        </div>

        {p.queueOpen && (
          <aside className="queue" aria-label="Queue">
            <h3>Up next</h3>
            <ol>
              {p.queue.map((q, i) => (
                <li key={`${q.id}-${i}`}>
                  <button className={`queue-row ${i === p.index ? 'is-current' : ''}`} onClick={() => p.jumpTo(i)} aria-current={i === p.index ? 'true' : undefined}>
                    <Artwork item={q} size="sm" />
                    <span className="track-meta"><strong>{q.title}</strong><small>{fmt(q.duration)}</small></span>
                  </button>
                </li>
              ))}
            </ol>
          </aside>
        )}
      </div>
    </div>
  );
}
