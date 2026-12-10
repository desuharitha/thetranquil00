import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { collection, doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../services/firebase.js';
import { useAccount } from './AccountContext.jsx';

const PlayCountsContext = createContext(null);

export function PlayCountsProvider({ children }) {
  const { user } = useAccount();
  const [counts, setCounts] = useState(null);
  const [error, setError] = useState('');
  const pending = useRef(new Map());
  const inFlight = useRef(new Set());
  const retryRef = useRef(() => {});
  useEffect(() => {
    const retryWhenActive = () => {
      if (document.visibilityState === 'visible') retryRef.current();
    };
    const retryOnline = () => retryRef.current();
    window.addEventListener('online', retryOnline);
    document.addEventListener('visibilitychange', retryWhenActive);
    return () => {
      window.removeEventListener('online', retryOnline);
      document.removeEventListener('visibilitychange', retryWhenActive);
    };
  }, []);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(collection(db, 'playCounts'), snapshot => {
      setCounts(Object.fromEntries(snapshot.docs.map(item => [item.id, item.data().count])));
      if (!pending.current.size) setError('');
    }, () => {
      setCounts(null);
      setError('Public play counts are unavailable. Playback can continue.');
    });
  }, []);
  useEffect(() => {
    pending.current.clear();
  }, [user?.uid]);

  async function recordPlay(trackId, eventId) {
    const account = auth?.currentUser;
    if (!db || !account || account.isAnonymous) return;
    const key = account.uid + ':' + eventId;
    if (inFlight.current.has(key)) return;
    inFlight.current.add(key);
    pending.current.set(key, { uid: account.uid, trackId, eventId });
    try {
      await runTransaction(db, async transaction => {
        const receiptRef = doc(db, 'users', account.uid, 'playReceipts', trackId);
        const eventRef = doc(db, 'users', account.uid, 'playEvents', eventId);
        const countRef = doc(db, 'playCounts', trackId);
        const event = await transaction.get(eventRef);
        if (event.exists()) return;
        const receipt = await transaction.get(receiptRef);
        // One count per listener and recording in a 30-second window.
        if (receipt.exists() && Date.now() - receipt.data().countedAt.toMillis() < 30000) return;
        const count = await transaction.get(countRef);
        transaction.set(eventRef, { trackId, countedAt: serverTimestamp() });
        transaction.set(receiptRef, { eventId, countedAt: serverTimestamp() });
        transaction.set(countRef, {
          count: (count.data()?.count ?? 0) + 1,
          eventId, updatedAt: serverTimestamp(),
        });
      });
      pending.current.delete(key);
      if (auth.currentUser?.uid === account.uid && !pending.current.size) setError('');
    } catch (failure) {
      if (auth.currentUser?.uid === account.uid) {
        const reason = failure.code === 'permission-denied' ? 'Count permission denied; please report this.'
          : failure.code === 'resource-exhausted' ? 'Play-count service quota reached.'
            : 'A public play count could not be saved. Retry when connected.';
        setError(reason);
      }
    } finally {
      inFlight.current.delete(key);
    }
  }
  const retry = () => {
    for (const item of pending.current.values()) {
      if (item.uid === auth?.currentUser?.uid) void recordPlay(item.trackId, item.eventId);
    }
  };
  retryRef.current = retry;
  return <PlayCountsContext.Provider value={{ counts, recordPlay, error, retry, canRetry: pending.current.size > 0 }}>
    {children}
  </PlayCountsContext.Provider>;
}

export const usePlayCounts = () => useContext(PlayCountsContext);

export function PlayCountNotice() {
  const { error, canRetry, retry } = usePlayCounts();
  if (!error) return null;
  return <small role="status">{error} {canRetry && <button className="btn btn-ghost" onClick={retry}>Retry count</button>}</small>;
}

export function PlayTotal({ id }) {
  const { counts } = usePlayCounts();
  if (!counts) return null;
  const count = counts[id] ?? 0;
  return <span className="play-total">{count.toLocaleString()} {count === 1 ? 'play' : 'plays'}</span>;
}
