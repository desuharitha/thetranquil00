import { createContext, useContext, useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../services/firebase.js';
import { useCatalog } from './CatalogContext.jsx';
import { useAccount } from './AccountContext.jsx';
import { requestSongDeletion, decideSongDeletion } from '../services/songLifecycle.js';

const Context = createContext(null);
export function SongLifecycleProvider({ children }) {
  const { isOwner } = useCatalog();
  const { user } = useAccount();
  const [lifecycle, setLifecycle] = useState({});
  const [ready, setReady] = useState(!db);
  const [error, setError] = useState('');
  const [requests, setRequests] = useState({ uid: null, items: [], ready: false, error: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(collection(db, 'songLifecycle'), snapshot => {
      setLifecycle(Object.fromEntries(snapshot.docs.map(item => [item.id, item.data()])));
      setReady(true); setError('');
    }, () => { setReady(false); setError('Song availability could not be checked. Please refresh when connected.'); });
  }, []);
  useEffect(() => {
    setRequests({ uid: null, items: [], ready: false, error: '' });
    if (!db || !isOwner || !user) return;
    return onSnapshot(collection(db, 'songDeletionRequests'), snapshot => {
      setRequests({ uid: user.uid, items: snapshot.docs.map(item => ({ ...item.data(), id: item.id })), ready: true, error: '' });
    }, () => setRequests({ uid: user.uid, items: [], ready: false,
      error: 'Song management is unavailable. The updated Firestore rules may need publishing.' }));
  }, [isOwner, user?.uid]);
  async function perform(fn) {
    if (!isOwner || !user) throw Error('Owner access is required.');
    setBusy(true);
    try { return await fn(); } finally { setBusy(false); }
  }
  const ownerRequests = isOwner && requests.uid === user?.uid ? requests : { items: [], ready: false, error: '' };
  return <Context.Provider value={{ lifecycle, ready, error, requests: ownerRequests.items,
    managementReady: ownerRequests.ready && ready, managementError: ownerRequests.error, busy,
    requestDeletion: (track, reason) => perform(() => requestSongDeletion(db, user, track, reason)),
    decide: (id, action) => perform(() => decideSongDeletion(db, user, id, action)),
  }}>{children}</Context.Provider>;
}
export const useSongLifecycle = () => useContext(Context);
