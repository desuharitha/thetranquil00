import { useCallback, useEffect, useRef, useState } from 'react';
import { doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { accountError, db } from '../services/firebase.js';
import { useAccount } from './AccountContext.jsx';

const GUEST_KEY = 'tt00.library.v1';
export const emptyLibrary = () => ({ favorites: [], recent: [], playlists: [] });
function loadGuest() {
  try { return { ...emptyLibrary(), ...JSON.parse(localStorage.getItem(GUEST_KEY)) }; }
  catch { return emptyLibrary(); }
}

export function useSyncedLibrary() {
  const { user, loading } = useAccount();
  const [guest, setGuest] = useState(loadGuest);
  const [cloud, setCloud] = useState(null);
  const [connectionAttempt, setConnectionAttempt] = useState(0);
  const session = useRef(null);

  useEffect(() => {
    try { localStorage.setItem(GUEST_KEY, JSON.stringify(guest)); } catch { /* Storage unavailable. */ }
  }, [guest]);

  useEffect(() => {
    if (!user) {
      session.current = null;
      setCloud(null);
      return;
    }
    const current = {
      uid: user.uid, ref: doc(db, 'users', user.uid, 'library', 'main'),
      value: emptyLibrary(), revision: -1, ready: false, pending: [], running: false, error: '',
    };
    session.current = current;
    const publish = () => {
      if (session.current !== current) return;
      setCloud({ ...current, value: current.pending.reduce((value, update) => update(value), current.value) });
    };
    current.publish = publish;
    publish();
    const unsubscribe = onSnapshot(current.ref, snapshot => {
      if (current.pending.length) return;
      const data = snapshot.data();
      const revision = data?.revision ?? 0;
      if (revision < current.revision) return;
      current.value = data?.library ?? emptyLibrary();
      current.revision = revision;
      current.ready = true;
      current.error = '';
      publish();
    }, error => {
      current.error = accountError(error);
      current.ready = false;
      publish();
    });
    return () => {
      unsubscribe();
      if (session.current === current) session.current = null;
    };
  }, [user?.uid, connectionAttempt]);

  useEffect(() => {
    const warn = event => {
      if (!session.current?.pending.length) return;
      event.preventDefault();
      event.returnValue = '';
    };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, []);

  async function flush(current) {
    if (current.running || session.current !== current) return;
    current.running = true;
    current.error = '';
    current.publish();
    try {
      while (current.pending.length && session.current === current) {
        const update = current.pending[0];
        const result = await runTransaction(db, async transaction => {
          const snapshot = await transaction.get(current.ref);
          const data = snapshot.data();
          const library = update(data?.library ?? emptyLibrary());
          const revision = (data?.revision ?? 0) + 1;
          transaction.set(current.ref, { library, revision });
          return { library, revision };
        });
        current.value = result.library;
        current.revision = result.revision;
        current.pending.shift();
        current.publish();
      }
    } catch (error) {
      current.error = accountError(error) + ' Your changes are pending in this tab. Retry before signing out or closing it.';
    } finally {
      current.running = false;
      current.publish();
    }
  }

  const updateLibrary = useCallback((update) => {
    if (loading) return;
    if (!user) { setGuest(update); return; }
    const current = session.current;
    if (!current?.ready || current.uid !== user.uid) return;
    const visible = current.pending.reduce((value, change) => change(value), current.value);
    if (update(visible) === visible) return;
    current.pending.push(update);
    current.publish();
    void flush(current);
  }, [loading, user?.uid]);

  const active = cloud?.uid === user?.uid ? cloud : null;
  return {
    value: loading ? emptyLibrary() : user ? active?.value ?? emptyLibrary() : guest,
    updateLibrary,
    libraryLoading: loading || Boolean(user && !active?.ready),
    syncError: active?.error ?? '',
    syncing: Boolean(active?.running),
    pendingChanges: Boolean(active?.pending.length),
    retrySync: () => {
      if (session.current?.pending.length) void flush(session.current);
      else setConnectionAttempt(attempt => attempt + 1);
    },
  };
}
