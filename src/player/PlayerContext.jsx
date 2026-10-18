import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

/**
 * Player state for the UI. In mock mode, progress is simulated with a timer.
 * Codex: when MediaService.resolveStreamUrl returns a URL, swap the simulated
 * clock for a real <audio>/<video> element (see `mediaElementRef` in ExpandedPlayer)
 * and drive `position`/`playing` from its events. The public API below stays the same.
 */
const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off'); // off | all | one
  const [expanded, setExpanded] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const current = queue[index] ?? null;
  const stateRef = useRef();
  stateRef.current = { queue, index, shuffle, repeat };

  const playQueue = useCallback((items, startIndex = 0, startAt = 0) => {
    if (!items.length) return;
    setQueue(items);
    setIndex(startIndex);
    setPosition(startAt);
    setPlaying(true);
  }, []);

  const playItem = useCallback((item, context) => {
    const list = context?.length ? context : [item];
    playQueue(list, Math.max(0, list.findIndex((m) => m.id === item.id)));
  }, [playQueue]);

  const next = useCallback((auto = false) => {
    const { queue: q, index: i, shuffle: sh, repeat: rp } = stateRef.current;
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
    setPosition((p) => {
      if (p > 3) return 0;
      setIndex((i) => (i > 0 ? i - 1 : stateRef.current.queue.length - 1));
      return 0;
    });
  }, []);

  // Simulated playback clock (mock mode only)
  useEffect(() => {
    if (!playing || !current) return undefined;
    const t = setInterval(() => {
      setPosition((p) => {
        if (p + 1 >= current.duration) { queueMicrotask(() => next(true)); return current.duration; }
        return p + 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [playing, current, next]);

  const value = useMemo(() => ({
    queue, index, current, playing, position, shuffle, repeat, expanded, queueOpen,
    playQueue, playItem, next: () => next(false), previous,
    toggle: () => current && setPlaying((p) => !p),
    seek: (s) => setPosition(Math.max(0, Math.min(current?.duration ?? 0, s))),
    toggleShuffle: () => setShuffle((s) => !s),
    cycleRepeat: () => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')),
    jumpTo: (i) => { setIndex(i); setPosition(0); setPlaying(true); },
    setExpanded, setQueueOpen,
  }), [queue, index, current, playing, position, shuffle, repeat, expanded, queueOpen, playQueue, playItem, next, previous]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export const usePlayer = () => useContext(PlayerContext);
