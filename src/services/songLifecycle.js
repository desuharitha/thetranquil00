import { collection, doc, runTransaction, serverTimestamp } from 'firebase/firestore';

// Transactions and Firestore rules must agree: approval and archival are inseparable.
export async function requestSongDeletion(db, user, track, reason) {
  const trimmed = reason.trim();
  if (!trimmed || trimmed.length > 500) throw Error('Enter a reason of up to 500 characters.');
  const ref = doc(collection(db, 'songDeletionRequests'));
  await runTransaction(db, async tx => {
    const life = await tx.get(doc(db, 'songLifecycle', track.id));
    if (life.data()?.state === 'archived') throw Error('This song is already in Obsolete.');
    tx.set(ref, { trackId: track.id, title: track.title.slice(0, 200), reason: trimmed,
      status: 'pending', requestedBy: user.uid, requestedAt: serverTimestamp() });
  });
  return ref.id;
}

export async function decideSongDeletion(db, user, requestId, action) {
  if (!['approved', 'rejected', 'cancelled', 'restored'].includes(action)) throw Error('Invalid action.');
  await runTransaction(db, async tx => {
    const requestRef = doc(db, 'songDeletionRequests', requestId);
    const snapshot = await tx.get(requestRef);
    const value = snapshot.data();
    if (!value) throw Error('Request no longer exists.');
    const lifecycleRef = doc(db, 'songLifecycle', value.trackId);
    const life = await tx.get(lifecycleRef);
    if (action === 'restored') {
      if (value.status !== 'approved' || life.data()?.requestId !== requestId || life.data()?.state !== 'archived') {
        throw Error('This archive has already changed. Refresh and try again.');
      }
      tx.update(requestRef, { status: action, restoredBy: user.uid, restoredAt: serverTimestamp() });
      tx.set(lifecycleRef, { state: 'active', requestId, updatedAt: serverTimestamp() });
      return;
    }
    if (value.status !== 'pending') throw Error('This request has already been reviewed.');
    if (action === 'cancelled' ? value.requestedBy !== user.uid : value.requestedBy === user.uid) {
      throw Error(action === 'cancelled' ? 'Only the requester can cancel.' : 'A different owner must review this request.');
    }
    if (action === 'approved' && life.data()?.state === 'archived') throw Error('This song is already in Obsolete.');
    tx.update(requestRef, { status: action, reviewedBy: user.uid, reviewedAt: serverTimestamp() });
    if (action === 'approved') tx.set(lifecycleRef, { state: 'archived', requestId, updatedAt: serverTimestamp() });
  });
}

export const isArchived = (lifecycle, id) => lifecycle[id]?.state === 'archived';
