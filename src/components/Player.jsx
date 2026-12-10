import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import tranquilLogo from '../assets/tranquil-logo.jpeg';
import { AddToPlaylist, Artwork, FavButton, SeekBar, fmt, hueFor } from './Media.jsx';
import { usePlayer } from '../player/PlayerContext.jsx';
import { PlayTotal, PlayCountNotice } from '../state/PlayCountsContext.jsx';

/* Both players below are pure views over the single PlayerContext engine. */

function Transport({ big = false }) {
  const p = usePlayer();
  const s = big ? 26 : 18;
  return (
    <div className={`transport ${big ? 'transport-big' : ''}`}>
      <button className={`icon-btn opt ${p.shuffle ? 'is-on' : ''}`} onClick={p.toggleShuffle} aria-pressed={p.shuffle} aria-label="Shuffle" disabled={!p.current}><Icon name="shuffle" size={big ? 22 : 18} /></button>
      <button className="icon-btn opt" onClick={p.previous} aria-label="Previous" disabled={!p.current}><Icon name="prev" size={s} /></button>
      <button className="play-btn" onClick={p.toggle} aria-label={p.playing ? 'Pause' : 'Play'} disabled={!p.current}>
        <Icon name={p.playing ? 'pause' : 'play'} size={big ? 30 : 18} />
      </button>
      <button className="icon-btn" onClick={p.next} aria-label="Next" disabled={!p.current}><Icon name="next" size={s} /></button>
      <button className={`icon-btn opt ${p.repeat !== 'off' ? 'is-on' : ''}`} onClick={p.cycleRepeat} aria-label={`Repeat: ${p.repeat}`} disabled={!p.current}>
        <Icon name="repeat" size={big ? 22 : 18} />{p.repeat === 'one' && <span className="repeat-one">1</span>}
      </button>
    </div>
  );
}

function Volume() {
  const p = usePlayer();
  const v = p.muted ? 0 : p.volume;
  return (
    <div className="volume">
      <button className="icon-btn" onClick={p.toggleMute} aria-label={p.muted ? 'Unmute' : 'Mute'} aria-pressed={p.muted}>
        <Icon name={v === 0 ? 'volumeOff' : 'volume'} size={18} />
      </button>
      <SeekBar value={Math.round(v * 100)} max={100} onSeek={(x) => p.setVolume(x / 100)} label="Volume" compact format={(x) => `${x}%`} />
    </div>
  );
}

/**
 * Desktop: full-width bottom playback bar (always visible).
 * Mobile (<1024px): compact mini player above the tab bar — artwork, title, play/pause,
 * next and a thin progress line. Tapping it opens the full-screen player.
 */
export function PlaybackBar() {
  const p = usePlayer();
  const c = p.current;
  return (
    <section className={`pbar ${c ? '' : 'is-idle'}`} aria-label="Playback">
      {c && <div className="pbar-thin" aria-hidden="true"><span style={{ width: `${(p.duration ? p.position / p.duration : 0) * 100}%` }} /></div>}
      <div className="pbar-left">
        {c ? (
          <>
            <button className="pbar-info" onClick={() => p.setExpanded(true)} aria-label={`Open full player: ${c.title}`}>
              <Artwork item={c} size="sm" />
              <span className="pbar-text"><strong>{c.title}</strong><small>{c.artist}{c.mediaType === 'video' ? ' · Video' : ''}</small></span>
            </button>
            <FavButton id={c.id} className="desk-only" size={18} />
          </>
        ) : <span className="pbar-empty">Choose a recording to start listening</span>}
      </div>
      <div className="pbar-center">
        <Transport />
        {p.buffering && <small role="status">Buffering…</small>}
        {p.error && <small role="alert">{p.error}</small>}
        <div className="pbar-seek desk-only">
          <span className="time">{fmt(p.position)}</span>
          <SeekBar value={p.position} max={c?.duration ?? 0} onSeek={p.seek} compact />
          <span className="time">{fmt(c?.duration ?? 0)}</span>
        </div>
      </div>
      <div className="pbar-right desk-only">
        <button className={`icon-btn ${p.expanded && p.queueOpen ? 'is-on' : ''}`} disabled={!c}
          onClick={() => { p.setQueueOpen(true); p.setExpanded(true); }} aria-label="Queue"><Icon name="queue" size={18} /></button>
        <Volume />
        <button className="icon-btn" onClick={() => p.setExpanded(true)} disabled={!c} aria-label="Open full-screen player"><Icon name="expand" size={18} /></button>
      </div>
    </section>
  );
}

export function ExpandedPlayer() {
  const p = usePlayer();
  const ref = useRef(null);
  const touch = useRef(null);
  const [fullscreenNotice, setFullscreenNotice] = useState('');
  const c = p.current;

  useEffect(() => {
    if (!p.expanded) return undefined;
    const prevFocus = document.activeElement;
    ref.current?.querySelector('.collapse-btn')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape' && !document.fullscreenElement && !ref.current?.querySelector('video')?.webkitDisplayingFullscreen) p.setExpanded(false);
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

  useEffect(() => {
    if (!p.expanded) return;
    const video = ref.current?.querySelector('video');
    const restoreControls = () => {
      if (video && !document.fullscreenElement && !video.webkitDisplayingFullscreen) video.controls = false;
    };
    document.addEventListener('fullscreenchange', restoreControls);
    video?.addEventListener('webkitendfullscreen', restoreControls);
    return () => {
      document.removeEventListener('fullscreenchange', restoreControls);
      video?.removeEventListener('webkitendfullscreen', restoreControls);
      if (video) video.controls = false;
    };
  }, [p.expanded, c?.id]);

  const openVideoFullscreen = async () => {
    const video = ref.current?.querySelector('video');
    if (!video) return;
    setFullscreenNotice('');
    try {
      // Native controls remain accessible while the same engine fills the screen.
      video.controls = true;
      if (video.requestFullscreen && document.fullscreenEnabled) await video.requestFullscreen();
      else if (video.webkitEnterFullscreen && video.webkitSupportsFullscreen !== false) video.webkitEnterFullscreen();
      else throw new Error('Fullscreen unavailable');
    } catch {
      video.controls = false;
      setFullscreenNotice('Fullscreen is unavailable in this browser. You can keep watching here or rotate your device.');
    }
  };

  if (!p.expanded || !c) return null;
  const isVideo = c.mediaType === 'video';
  // Swipe left/right on the artwork for next/previous; swipe down to close.
  const onTouchStart = (e) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; };
  const onTouchEnd = (e) => {
    if (!touch.current) return;
    const t = e.changedTouches[0], dx = t.clientX - touch.current.x, dy = t.clientY - touch.current.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) (dx < 0 ? p.next : p.previous)();
    else if (dy > 90) p.setExpanded(false);
    touch.current = null;
  };

  return (
    <div className={`expanded ${isVideo ? 'expanded-video' : 'expanded-audio'}`} role="dialog" aria-modal="true" aria-label={`Player: ${c.title}`} ref={ref} style={{ '--h': hueFor(c) }}>
      <div className="expanded-bg" aria-hidden="true" />
      <header className="expanded-head">
        <button className="icon-btn collapse-btn" onClick={() => p.setExpanded(false)} aria-label="Close full-screen player"><Icon name="chevronDown" size={26} /></button>
        <span className="eyebrow">Now playing{isVideo ? ' · Video' : ''}</span>
        <button className={`icon-btn ${p.queueOpen ? 'is-on' : ''}`} onClick={() => p.setQueueOpen(!p.queueOpen)} aria-pressed={p.queueOpen} aria-label="Queue"><Icon name="queue" /></button>
      </header>

      <div className={`expanded-body ${p.queueOpen ? 'with-queue' : ''}`}>
        <div className="stage">
          {isVideo && (
            <div className="stage-media" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
              <div className="video-region" data-media-slot="video" ref={p.setMediaHost} />
            </div>
          )}
          {!isVideo && (
            <div className="stage-media" aria-hidden="true">
              <div className={`piano-record ${p.playing ? 'is-playing' : ''}`}>
                <img className="piano-record-disc" src={tranquilLogo} alt="" draggable={false} />
              </div>
            </div>
          )}
          <div className="stage-controls">
            <div className="stage-meta">
              <div><h2>{c.title}</h2><p>{c.artist} <PlayTotal id={c.id} /></p></div>
              <div className="stage-meta-actions">
                {isVideo && <button className="icon-btn" onClick={openVideoFullscreen} aria-label="Enter video fullscreen" title="Fullscreen"><Icon name="expand" size={24} /></button>}
                <AddToPlaylist itemId={c.id} categories={c.categories} masterCategories={c.masterCategories} album={c.album} trackTitle={c.title} up /><FavButton id={c.id} size={24} /></div>
            </div>
            <div className="stage-seek">
              <SeekBar value={p.position} max={c.duration} onSeek={p.seek} />
              <div className="times"><span>{fmt(p.position)}</span><span>-{fmt(c.duration - p.position)}</span></div>
            </div>
            <Transport big />
            {isVideo && fullscreenNotice && <p role="status">{fullscreenNotice}</p>}
            {p.buffering && <p role="status">Buffering…</p>}
            {p.error && <p role="alert">{p.error}</p>}
            <PlayCountNotice />
            <div className={`stage-volume ${isVideo ? "desk-only" : ""}`}><Volume /></div>
          </div>
        </div>

        {p.queueOpen && (
          <aside className="queue" aria-label="Queue">
            <h3>Queue <small>{p.queue.length} items</small></h3>
            <ol>
              {p.queue.map((q, i) => (
                <li key={`${q.id}-${i}`}>
                  <button className={`queue-row ${i === p.index ? 'is-current' : ''}`} onClick={() => p.jumpTo(i)} aria-current={i === p.index ? 'true' : undefined}>
                    <Artwork item={q} size="sm" />
                    <span className="track-meta"><strong>{q.title}</strong><small>{i === p.index ? 'Now playing' : fmt(q.duration)}</small></span>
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
