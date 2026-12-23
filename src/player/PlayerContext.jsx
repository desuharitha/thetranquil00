import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getMediaService } from '../services/mediaService.js';
import { usePlayCounts } from '../state/PlayCountsContext.jsx';
import { createListenTracker } from './listenTracker.js';
import { useSongLifecycle } from '../state/SongLifecycleContext.jsx';
import { isArchived } from '../services/songLifecycle.js';
import { useCatalog } from '../state/CatalogContext.jsx';

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const { recordPlay } = usePlayCounts();
  const { metadata } = useCatalog();
  const lifecycle = useSongLifecycle();
  const availability = useRef(lifecycle);
  availability.current = lifecycle;
  const countPlay = useRef(recordPlay);
  countPlay.current = recordPlay;
  const listenTracker = useRef(null);
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffering, setBuffering] = useState(false);
  const [error, setError] = useState('');
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off');
  const [volume, setVolumeState] = useState(.8);
  const [muted, setMuted] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [request, setRequest] = useState(0);
  // One element survives screen changes and moves into the expanded video slot.
  const [media] = useState(() => {
    const video = document.createElement('video');
    video.playsInline = true;
    video.preload = 'metadata';
    // Direct media playback needs no CORS permission; no canvas/Web Audio access is used.
    video.style.cssText = 'width:100%;height:100%;max-height:60vh;object-fit:contain';
    video.setAttribute('aria-label', 'Recording video');
    return video;
  });
  const parking = useRef(null);
  const host = useRef(null);
  const state = useRef({});
  const generation = useRef(0);
  const resume = useRef(0);
  const wantPlay = useRef(false);
  // Apply shared name edits without changing the source request or restarting audio.
  const displayQueue = useMemo(() => queue.map(track => ({ ...track, title: metadata[track.id]?.title ?? track.title })), [queue, metadata]);
  const raw = displayQueue[index] ?? null;
  const current = raw ? { ...raw, duration } : null;
  state.current = { queue, index, shuffle, repeat, position };

  const attempt = useCallback(() => {
    const selected = state.current.queue[state.current.index];
    if (!selected || !availability.current.ready || isArchived(availability.current.lifecycle, selected.id)) return;
    const sourceGeneration = generation.current;
    wantPlay.current = true;
    setError('');
    media.play().catch(e => {
      if (e.name === 'AbortError' || sourceGeneration !== generation.current) return;
      wantPlay.current = false;
      setPlaying(false);
      setBuffering(false);
      setError(e.name === 'NotAllowedError'
        ? 'Playback needs a tap on Play in this browser.'
        : 'Unable to play this recording. Check your connection, source availability, and browser format support.');
    });
  }, [media]);

  const select = useCallback((i, start = 0) => {
    resume.current = start;
    wantPlay.current = true;
    setIndex(i);
    setRequest(n => n + 1);
  }, []);
  const playQueue = useCallback((items, startIndex = 0, startAt = 0) => {
    if (!items?.length) return;
    if (!availability.current.ready) return;
    const allowed = items.filter(track => !isArchived(availability.current.lifecycle, track.id));
    if (!allowed.length) return;
    const selectedId = items[Math.max(0, Math.min(items.length - 1, startIndex))]?.id;
    setQueue(allowed);
    select(Math.max(0, allowed.findIndex(track => track.id === selectedId)), Math.max(0, startAt));
  }, [select]);
  useEffect(() => {
    const allowed = queue.filter(track => lifecycle.ready && !isArchived(lifecycle.lifecycle, track.id));
    if (allowed.length === queue.length) return;
    if (!allowed.some(track => track.id === raw?.id)) {
      wantPlay.current = false;
      listenTracker.current = null;
      media.pause();
      setPlaying(false);
      setIndex(-1);
      setExpanded(false);
    } else setIndex(allowed.findIndex(track => track.id === raw.id));
    setQueue(allowed);
  }, [lifecycle.ready, lifecycle.lifecycle, queue, raw?.id, media]);
  const playItem = useCallback((item, context) => {
    const list = context?.length ? context : [item];
    playQueue(list, Math.max(0, list.findIndex(m => m.id === item.id)));
  }, [playQueue]);
  const seek = useCallback(seconds => {
    if (!Number.isFinite(media.duration) || !Number.isFinite(seconds)) return;
    media.currentTime = Math.max(0, Math.min(media.duration, seconds));
  }, [media]);
  const next = useCallback((auto = false) => {
    const { queue: q, index: i, shuffle: sh, repeat: rp } = state.current;
    if (!q.length) return;
    if (auto && rp === 'one' && q[i]) {
      const eventId = crypto.randomUUID();
      listenTracker.current = createListenTracker(() => countPlay.current(q[i].id, eventId));
      media.currentTime = 0; attempt(); return;
    }
    let n = sh && q.length > 1 ? (i + 1 + Math.floor(Math.random() * (q.length - 1))) % q.length : i + 1;
    if (n >= q.length) {
      if (rp === 'all' || !auto) n = 0;
      else { wantPlay.current = false; setPlaying(false); return; }
    }
    select(n);
  }, [media, attempt, select]);
  const previous = useCallback(() => {
    const { queue: q, index: i, position: p } = state.current;
    if (!q.length) return;
    if (p > 3) { seek(0); return; }
    select(i > 0 ? i - 1 : q.length - 1);
  }, [select, seek]);
  const toggle = useCallback(() => {
    if (!state.current.queue.length) return;
    if (wantPlay.current && (!media.paused || media.readyState === 0)) {
      wantPlay.current = false;
      media.pause();
      setBuffering(false);
    } else attempt();
  }, [media, attempt]);

  useEffect(() => {
    let alive = true;
    const id = ++generation.current;
    const eventId = crypto.randomUUID();
    listenTracker.current = raw ? createListenTracker(() => countPlay.current(raw.id, eventId)) : null;
    media.pause();
    media.removeAttribute('src');
    media.load();
    setPosition(0);
    setDuration(0);
    setError('');
    setPlaying(false);
    setBuffering(!!raw);
    if (!raw) return;
    // Selecting a video should reveal its picture, not leave it in the hidden mini-player engine.
    if (raw.mediaType === 'video') setExpanded(true);
    getMediaService().resolveStreamUrl(raw).then(url => {
      if (!alive || id !== generation.current) return;
      if (!url) throw Error('No playable source');
      media.src = url;
      media.load();
      if (wantPlay.current) attempt();
    }).catch(() => {
      if (!alive) return;
      wantPlay.current = false;
      setError('This recording has no available playback source.');
      setBuffering(false);
    });
    return () => { alive = false; };
  }, [raw?.id, request, media, attempt]);

  useEffect(() => {
    const updateDuration = () => setDuration(Number.isFinite(media.duration) ? media.duration : 0);
    let active = false;
    const measure = (ended = false) => listenTracker.current?.sample({
      // Mobile monotonic clocks can stop during device sleep while audio advances.
      // Media progress and seeking checks still bound the listening credit.
      now: Date.now(), position: media.currentTime, duration: media.duration,
      rate: media.playbackRate, active, seeking: media.seeking, ended,
    });
    const handlers = {
      loadedmetadata: () => {
        updateDuration();
        if (resume.current) { seek(resume.current); resume.current = 0; }
      },
      durationchange: updateDuration,
      timeupdate: () => {
        measure();
        setPosition(media.currentTime);
        if (navigator.mediaSession?.setPositionState && Number.isFinite(media.duration) && media.duration > 0) {
          try {
            navigator.mediaSession.setPositionState({ duration: media.duration, playbackRate: media.playbackRate, position: Math.min(media.duration, media.currentTime) });
          } catch { /* Optional browser capability. */ }
        }
      },
      playing: () => { active = true; measure(); setPlaying(true); setBuffering(false); },
      pause: () => { measure(); active = false; measure(); setPlaying(false); },
      waiting: () => { measure(); active = false; measure(); setBuffering(true); },
      seeking: () => { active = false; measure(); setBuffering(true); },
      seeked: () => { active = !media.paused && media.readyState >= 3; measure(); setBuffering(false); },
      canplay: () => setBuffering(false),
      ended: () => { measure(true); active = false; next(true); },
      ratechange: () => measure(),
      error: () => {
        if (!media.hasAttribute('src')) return;
        wantPlay.current = false;
        setPlaying(false);
        setBuffering(false);
        setError(`Media unavailable or unsupported (error ${media.error?.code ?? 'unknown'}). Check network access or try another recording.`);
      },
    };
    for (const [event, fn] of Object.entries(handlers)) media.addEventListener(event, fn);
    const onVisibility = () => measure();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      for (const [event, fn] of Object.entries(handlers)) media.removeEventListener(event, fn);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [media, next, seek]);

  useEffect(() => { media.volume = volume; media.muted = muted; }, [media, volume, muted]);
  const setMediaHost = useCallback(node => {
    host.current = node;
    (node || parking.current)?.appendChild(media);
  }, [media]);
  useEffect(() => {
    if (!host.current) parking.current?.appendChild(media);
    return () => {
      generation.current++;
      wantPlay.current = false;
      media.pause();
      media.removeAttribute('src');
      media.load();
      media.remove();
    };
  }, [media]);

  useEffect(() => {
    if (!navigator.mediaSession) return;
    if (raw && typeof MediaMetadata !== 'undefined') {
      navigator.mediaSession.metadata = new MediaMetadata({ title: raw.title, artist: raw.artist, album: 'Tranquils Sound Cave', ...(raw.artworkUrl ? { artwork: [{ src: raw.artworkUrl }] } : {}) });
    }
    navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    const actions = {
      play: attempt,
      pause: () => { wantPlay.current = false; media.pause(); },
      previoustrack: previous,
      nexttrack: () => next(false),
      seekto: d => seek(d.seekTime ?? 0),
      seekbackward: d => seek(media.currentTime - (d.seekOffset ?? 10)),
      seekforward: d => seek(media.currentTime + (d.seekOffset ?? 10)),
    };
    for (const [action, fn] of Object.entries(actions)) {
      try { navigator.mediaSession.setActionHandler(action, fn); } catch { /* Unsupported action. */ }
    }
    return () => {
      for (const action of Object.keys(actions)) {
        try { navigator.mediaSession.setActionHandler(action, null); } catch { /* Unsupported action. */ }
      }
    };
  }, [raw?.id, raw?.title, playing, attempt, media, next, previous, seek]);

  const value = useMemo(() => ({
    queue: displayQueue, index, current, playing, position, duration, buffering, error, shuffle, repeat, volume, muted, expanded, queueOpen,
    playQueue, playItem, previous, next: () => next(false), toggle, seek,
    toggleShuffle: () => setShuffle(x => !x), setShuffle,
    cycleRepeat: () => setRepeat(r => r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'),
    setVolume: v => { setVolumeState(Math.max(0, Math.min(1, v))); setMuted(false); },
    toggleMute: () => setMuted(m => !m),
    jumpTo: i => { if (i >= 0 && i < queue.length) select(i); },
    setExpanded, setQueueOpen, setMediaHost,
  }), [queue, displayQueue, index, current, playing, position, duration, buffering, error, shuffle, repeat, volume, muted, expanded, queueOpen, playQueue, playItem, previous, next, toggle, seek, select, setMediaHost]);

  return <PlayerContext.Provider value={value}>{children}<div ref={parking} hidden aria-hidden="true" /></PlayerContext.Provider>;
}

export const usePlayer = () => useContext(PlayerContext);
