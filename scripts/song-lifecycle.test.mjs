import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp, writeBatch, terminate } from 'firebase/firestore';
import { requestSongDeletion, decideSongDeletion, isArchived } from '../src/services/songLifecycle.js';

const projectId = 'demo-tranquil-lifecycle';
const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host || !/^(127\.0\.0\.1|localhost):\d+$/.test(host)) throw Error('Run only through the local Firestore emulator.');
const clients = [];
function client(uid, owner = true, verified = true) {
  const app = initializeApp({ projectId, apiKey: 'emulator-only' }, `${uid}-${clients.length}`);
  const db = getFirestore(app);
  const [hostname, port] = host.split(':');
  connectFirestoreEmulator(db, hostname, Number(port), { mockUserToken: {
    sub: uid, user_id: uid, email: owner ? `${uid}@example.test` : 'listener@example.test',
    email_verified: verified, firebase: { sign_in_provider: 'google.com' },
  } });
  clients.push({ app, db });
  return db;
}
const a = client('ownerA'), b = client('ownerB'), outsider = client('listener', false);
const unverified = client('ownerA', true, false);
before(async () => {
  const response = await fetch(`http://${host}/v1/projects/${projectId}/databases/(default)/documents/settings/owners`, {
    method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { emails: { arrayValue: { values: ['ownerA@example.test', 'ownerB@example.test'].map(stringValue => ({ stringValue })) } } } }),
  });
  assert.equal(response.status, 200);
});
after(async () => { for (const { db, app } of clients) { await terminate(db); await deleteApp(app); } });
const userA = { uid: 'ownerA' }, userB = { uid: 'ownerB' };
const track = id => ({ id, title: 'Test song ' + id });
async function denied(promise) { await assert.rejects(promise, failure => failure.code === 'permission-denied'); }

test('different owner approves atomically; any owner restores while preserving the audit', async () => {
  const id = await requestSongDeletion(a, userA, track('restore'), 'Replace test version');
  await decideSongDeletion(b, userB, id, 'approved');
  const archived = (await getDoc(doc(a, 'songLifecycle', 'restore'))).data();
  assert.equal(isArchived({ restore: archived }, 'restore'), true);
  await decideSongDeletion(a, userA, id, 'restored');
  const restored = (await getDoc(doc(a, 'songLifecycle', 'restore'))).data();
  assert.equal(restored.state, 'active');
  const audit = (await getDoc(doc(a, 'songDeletionRequests', id))).data();
  assert.equal(audit.requestedBy, 'ownerA'); assert.equal(audit.reviewedBy, 'ownerB');
  assert.equal(audit.restoredBy, 'ownerA'); assert.equal(audit.reason, 'Replace test version');
  await assert.rejects(decideSongDeletion(b, userB, id, 'approved'), /already been reviewed/);
});

test('rules reject self-approval even when a client bypasses the UI and service', async () => {
  const id = await requestSongDeletion(a, userA, track('self'), 'Reason');
  const batch = writeBatch(a);
  batch.update(doc(a, 'songDeletionRequests', id), { status: 'approved', reviewedBy: 'ownerA', reviewedAt: serverTimestamp() });
  batch.set(doc(a, 'songLifecycle', 'self'), { state: 'archived', requestId: id, updatedAt: serverTimestamp() });
  await denied(batch.commit());
  assert.equal((await getDoc(doc(a, 'songDeletionRequests', id))).data().status, 'pending');
  assert.equal((await getDoc(doc(a, 'songLifecycle', 'self'))).exists(), false);
});

test('non-owners and unverified accounts cannot request, review or read private audits', async () => {
  const id = await requestSongDeletion(a, userA, track('private'), 'Reason');
  await denied(requestSongDeletion(outsider, { uid: 'listener' }, track('unauthorized'), 'Reason'));
  await denied(requestSongDeletion(unverified, userA, track('unverified'), 'Reason'));
  await denied(getDoc(doc(outsider, 'songDeletionRequests', id)));
  await denied(updateDoc(doc(outsider, 'songDeletionRequests', id), { status: 'rejected', reviewedBy: 'listener', reviewedAt: serverTimestamp() }));
});

test('approval alone and direct archival both fail; immutable audit fields cannot change', async () => {
  const id = await requestSongDeletion(a, userA, track('atomic'), 'Original reason');
  await denied(updateDoc(doc(b, 'songDeletionRequests', id), { status: 'approved', reviewedBy: 'ownerB', reviewedAt: serverTimestamp() }));
  await denied(setDoc(doc(b, 'songLifecycle', 'atomic'), { state: 'archived', requestId: id, updatedAt: serverTimestamp() }));
  await denied(updateDoc(doc(b, 'songDeletionRequests', id), { reason: 'Changed', status: 'rejected', reviewedBy: 'ownerB', reviewedAt: serverTimestamp() }));
  await denied(deleteDoc(doc(a, 'songDeletionRequests', id)));
});

test('requester cancels; another owner rejects; neither action archives audio', async () => {
  const cancelId = await requestSongDeletion(a, userA, track('cancel'), 'Reason');
  await decideSongDeletion(a, userA, cancelId, 'cancelled');
  assert.equal((await getDoc(doc(a, 'songDeletionRequests', cancelId))).data().status, 'cancelled');
  const rejectId = await requestSongDeletion(a, userA, track('reject'), 'Reason');
  await decideSongDeletion(b, userB, rejectId, 'rejected');
  assert.equal((await getDoc(doc(a, 'songLifecycle', 'reject'))).exists(), false);
});

test('competing approvals cannot overwrite the archive; restoration cannot reuse an old approval', async () => {
  const first = await requestSongDeletion(a, userA, track('race'), 'First');
  const second = await requestSongDeletion(a, userA, track('race'), 'Second');
  const result = await Promise.allSettled([decideSongDeletion(b, userB, first, 'approved'), decideSongDeletion(b, userB, second, 'approved')]);
  assert.equal(result.filter(item => item.status === 'fulfilled').length, 1);
  const life = (await getDoc(doc(a, 'songLifecycle', 'race'))).data();
  await denied(setDoc(doc(a, 'songLifecycle', 'race'), { state: 'active', requestId: life.requestId, updatedAt: serverTimestamp() }));
  await decideSongDeletion(a, userA, life.requestId, 'restored');
  await denied(setDoc(doc(b, 'songLifecycle', 'race'), { state: 'archived', requestId: life.requestId, updatedAt: serverTimestamp() }));
});

test('listeners can read availability without accessing the private audit', async () => {
  const life = await getDoc(doc(outsider, 'songLifecycle', 'restore'));
  assert.equal(life.data().state, 'active');
  await denied(deleteDoc(doc(a, 'songLifecycle', 'restore')));
});

test('only owners can rename shared songs; audio locations and unrelated metadata remain intact', async () => {
  const ref = doc(a, 'catalog', 'metadata');
  await setDoc(ref, { recordings: {
    rename: { title: 'Original title', album: 'Test album', categories: ['Solo'], objectKey: 'uploads/test.mp3' },
    another: { title: 'Another song' },
  } });
  await updateDoc(ref, { 'recordings.rename.title': 'Updated shared title' });
  const result = (await getDoc(doc(b, 'catalog', 'metadata'))).data().recordings;
  assert.equal(result.rename.title, 'Updated shared title');
  assert.equal(result.rename.objectKey, 'uploads/test.mp3');
  assert.equal(result.rename.album, 'Test album');
  assert.deepEqual(result.rename.categories, ['Solo']);
  assert.equal(result.another.title, 'Another song');
  await denied(updateDoc(doc(outsider, 'catalog', 'metadata'), { 'recordings.rename.title': 'Unauthorized change' }));
  await denied(updateDoc(doc(unverified, 'catalog', 'metadata'), { 'recordings.rename.title': 'Unverified change' }));
});
