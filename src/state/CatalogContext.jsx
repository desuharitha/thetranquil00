import { createContext, useContext, useEffect, useState } from 'react';
import { doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { accountError, db } from '../services/firebase.js';
import { useAccount } from './AccountContext.jsx';

const CatalogContext = createContext(null);

export function CatalogProvider({ children }) {
  const { user } = useAccount();
  const [owners, setOwners] = useState(null);
  const [metadata, setMetadata] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(doc(db, 'catalog', 'metadata'), snapshot => {
      setMetadata(snapshot.data()?.recordings ?? {});
      setError('');
    }, failure => setError(accountError(failure)));
  }, []);
  useEffect(() => {
    setOwners(null);
    if (!db || !user?.emailVerified) return;
    return onSnapshot(doc(db, 'settings', 'owners'), snapshot => {
      setOwners({ uid: user.uid, emails: snapshot.data()?.emails ?? [] });
    }, () => setOwners(null));
  }, [user?.uid, user?.emailVerified]);
  const isOwner = Boolean(user && owners?.uid === user.uid && owners.emails.includes(user.email));
  async function saveRecording(id, value) {
    if (!isOwner) throw new Error('Owner access is required.');
    setSaving(true);
    setError('');
    try {
      const ref = doc(db, 'catalog', 'metadata');
      await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(ref);
        const recordings = snapshot.data()?.recordings ?? {};
        transaction.set(ref, { recordings: { ...recordings, [id]: { ...recordings[id], ...value } } });
      });
    } catch (failure) {
      setError(accountError(failure));
      throw failure;
    } finally {
      setSaving(false);
    }
  }
  return <CatalogContext.Provider value={{
    metadata, isOwner, ownerEmails: isOwner ? owners.emails : [], error, saving, saveRecording,
  }}>{children}</CatalogContext.Provider>;
}

export const useCatalog = () => useContext(CatalogContext);
