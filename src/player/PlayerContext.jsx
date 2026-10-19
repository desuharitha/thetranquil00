import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

/**
 * The single, centralized playback engine. Both the bottom bar / mini player and the
 * expanded player read from and control THIS state — there is no second engine.
 *
 * Mock mode: progress is simulated with a 1s clock.
 * Codex: when MediaService.resolveStreamUrl returns a URL, replace the simulated clock
 * with one real <audio>/<video> element owned here, drive `position`/`playing` from its
 * events, and apply `volume`/`muted` to it. The public API below stays the same.
 */
const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off'); // off | all | one
  const [volume, setVolumeState] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const current = queue[index] ?? null;

  const ref = useRef();
  ref.current = { queue, index, shuffle, repeat, position };

  const playQueue = useCallback((items, startIndex = 0, startAt = 0) => {
    if (!items?.length) return;
    setQueue(items); setIndex(startIndex); setPosition(startAt); setPlaying(true);
  }, []);

  const playItem = useCallback((item, context) => {
    const list = context?.length ? context : [item];
    playQueue(list, Math.max(0, list.findIndex((m) => m.id === item.id)));
  }, [playQueue]);

  const next = useCallback((auto = false) => {
    const { queue: q, index: i, shuffle: sh, repeat: rp } = ref.current;
    if (!q.length) return;
    if (auto && rp === 'one') { setPosition(0); return; }
    let n = sh && q.length > 1 ? (i + 1 + Math.floor(Math.random() * (q.length - 1))) % q.length : i + 1;
    if (n >= q.length) {
      if (rp === 'all' || !auto) n = 0;
      else { setPlaying(false); setPosition(0); return; }
    }
    setIndex(n); setPosition(0);
  }, []);

  const previous = useCallback(() => {
    const { queue: q, position: p } = ref.current;
    if (p > 3) { setPosition(0); return; }
    setIndex((i) => (i > 0 ? i - 1 : q.length - 1));
    setPosition(0);
  }, []);

  // Simulated playback clock (mock mode only)
  useEffect(() => {
    if (!playing || !current) return undefined;
    const t = setInterval(() => {
      const p = ref.current.position + 1;
      if (p >= current.duration) next(true); else setPosition(p);
    }, 1000);
    return () => clearInterval(t);
  }, [playing, current, next]);

  const value = useMemo(() => ({
    queue, index, current, playing, position, shuffle, repeat, volume, muted, expanded, queueOpen,
    playQueue, playItem, previous,
    next: () => next(false),
    toggle: () => current && setPlaying((x) => !x),
    seek: (s) => setPosition(Math.max(0, Math.min(current?.duration ?? 0, s))),
    toggleShuffle: () => setShuffle((x) => !x),
    setShuffle,
    cycleRepeat: () => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')),
    setVolume: (v) => { setVolumeState(Math.max(0, Math.min(1, v))); setMuted(false); },
    toggleMute: () => setMuted((m) => !m),
    jumpTo: (i) => { setIndex(i); setPosition(0); setPlaying(true); },
    setExpanded, setQueueOpen,
  }), [queue, index, current, playing, position, shuffle, repeat, volume, muted, expanded, queueOpen, playQueue, playItem, next, previous]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export const usePlayer = () => useContext(PlayerContext);
