import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { accountError, db } from '../services/firebase.js';
import { useAccount } from './AccountContext.jsx';
import { getMediaService } from '../services/mediaService.js';
import { CATEGORY_OPTIONS, normalizeCategories } from '../services/libraryGroups.js';

const CatalogContext = createContext(null);

export function CatalogProvider({ children }) {
  const { user } = useAccount();
  const [owners, setOwners] = useState(null);
  const [metadata, setMetadata] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [sourceRecords, setSourceRecords] = useState([]);
  useEffect(() => {
    let active = true;
    getMediaService().listMedia().then(records => {
      if (active) setSourceRecords(records);
    }).catch(() => { /* The library screen reports catalog loading errors. */ });
    return () => { active = false; };
  }, []);
  const suggestions = useMemo(() => {
    const records = new Map(sourceRecords.map(record => [record.id, record]));
    for (const [id, value] of Object.entries(metadata)) {
      records.set(id, { ...records.get(id), ...value });
    }
    const albumNames = new Set();
    const tagNames = new Set(CATEGORY_OPTIONS);
    for (const record of records.values()) {
      if (record.album?.trim()) albumNames.add(record.album.trim());
      for (const tag of normalizeCategories(record.categories ?? [])) tagNames.add(tag);
    }
    const byName = (a, b) => a.localeCompare(b);
    return { albumNames: [...albumNames].sort(byName), tagNames: [...tagNames].sort(byName) };
  }, [sourceRecords, metadata]);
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
  const addUploadedRecording = recording => setMetadata(current => ({
    ...current, [recording.id]: recording,
  }));
  async function renameRecording(id, title) {
    const trimmed = title.trim();
    if (!trimmed || trimmed.length > 200) throw Error('Enter a song name of 1–200 characters.');
    await saveRecording(id, { title: trimmed });
  }
  return <CatalogContext.Provider value={{
    metadata, isOwner, ownerEmails: isOwner ? owners.emails : [], error, saving, saveRecording, renameRecording, addUploadedRecording, ...suggestions,
  }}>{children}</CatalogContext.Provider>;
}

export const useCatalog = () => useContext(CatalogContext);
