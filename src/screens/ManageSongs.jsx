import { useState } from 'react';
import { useAccount } from '../state/AccountContext.jsx';
import { useCatalog } from '../state/CatalogContext.jsx';
import { useSongLifecycle } from '../state/SongLifecycleContext.jsx';
import { isArchived } from '../services/songLifecycle.js';

export function ManageSongs({ tracks }) {
  const { user } = useAccount();
  const catalog = useCatalog();
  const life = useSongLifecycle();
  const [tab, setTab] = useState('active');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null);
  const [title, setTitle] = useState('');
  if (!catalog.isOwner) return null;
  async function act(fn, message) {
    setError(''); setNotice('');
    try { await fn(); setNotice(message); setSelected(null); setReason(''); setEditing(null); }
    catch (failure) { setError(failure.code === 'permission-denied'
      ? 'Permission denied. Check that you are signed in as an owner and the current Firestore rules are published.' : failure.message); }
  }
  const pending = life.requests.filter(item => item.status === 'pending');
  const visible = tracks.filter(track => isArchived(life.lifecycle, track.id) === (tab === 'obsolete')
    && `${track.title} ${track.artist ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));
  const history = [...life.requests].sort((a, b) => (b.requestedAt?.seconds ?? 0) - (a.requestedAt?.seconds ?? 0));
  return <section className="manage-songs" aria-labelledby="manage-songs-title">
    <h2 id="manage-songs-title">Manage existing songs</h2>
    <p className="muted">Deletion needs approval from another owner. Approved songs go to Obsolete and can be restored.</p>
    <p className="muted">Audio is retained in R2. Previously shared direct audio links remain accessible.</p>
    {(life.error || life.managementError || error) && <p role="alert" className="error">{error || life.managementError || life.error}</p>}
    {notice && <p role="status">{notice}</p>}
    {!life.managementReady && !life.managementError && <p role="status">Loading song management…</p>}
    <div className="pills" role="group" aria-label="Manage song views">
      {[['active', 'Active songs'], ['pending', `Pending approval (${pending.length})`], ['obsolete', 'Obsolete'], ['history', 'History']].map(([key, label]) =>
        <button key={key} className={`pill ${tab === key ? 'is-on' : ''}`} aria-pressed={tab === key} onClick={() => { setTab(key); setSelected(null); setEditing(null); }}>{label}</button>)}
    </div>
    {['active', 'obsolete'].includes(tab) && <>
      <label className="manage-search">Search songs<input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
      <p className="muted">{visible.length} songs</p>
      <ul className="manage-song-list">{visible.map(track => {
        const request = pending.find(item => item.trackId === track.id);
        return <li key={track.id}>
          <span><strong>{track.title}</strong><small>{track.artist}</small></span>
          <div className="manage-actions">
          <button className="btn btn-ghost" disabled={catalog.saving || life.busy} aria-label={`Edit name of ${track.title}`}
            onClick={() => { setEditing(track); setTitle(track.title); setSelected(null); setError(''); setNotice(''); }}>Edit name</button>
          {tab === 'obsolete' ? <button className="btn btn-ghost" disabled={life.busy || !life.managementReady}
            onClick={() => act(() => life.decide(life.lifecycle[track.id].requestId, 'restored'), 'Song restored to the Library.')}>Restore</button>
            : <button className="btn btn-ghost" disabled={life.busy || !life.managementReady || Boolean(request)}
              onClick={() => { setSelected(track); setEditing(null); setReason(''); setError(''); }}>{request ? 'Pending approval' : 'Request deletion'}</button>}
          </div>
        </li>;
      })}</ul>
      {!visible.length && <p>No songs in this view.</p>}
    </>}
    {editing && <form key={editing.id} className="upload-form" onSubmit={event => {
      event.preventDefault(); act(() => catalog.renameRecording(editing.id, title), 'Song name updated for everyone.');
    }}><fieldset disabled={catalog.saving || life.busy}><legend>Edit song name</legend>
      <label>Song name<input autoFocus required maxLength={200} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <p className="muted">This updates the shared song title, including playlists and the player.</p>
      <button className="btn btn-primary" disabled={!title.trim()} type="submit">{catalog.saving ? 'Saving…' : 'Save name'}</button>
      <button className="btn btn-ghost" type="button" onClick={() => setEditing(null)}>Cancel</button>
    </fieldset></form>}
    {selected && tab === 'active' && <form key={selected.id} className="upload-form" onSubmit={event => {
      event.preventDefault(); act(() => life.requestDeletion(selected, reason), 'Deletion requested. The song remains active until another owner approves.');
    }}><fieldset disabled={life.busy || !life.managementReady}><legend>Request deletion: {selected.title}</legend>
      <label>Reason<textarea autoFocus required maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></label>
      <button className="btn btn-primary" disabled={!reason.trim()} type="submit">Send deletion request</button>
      <button className="btn btn-ghost" type="button" onClick={() => setSelected(null)}>Cancel</button>
    </fieldset></form>}
    {['pending', 'history'].includes(tab) && <ul className="manage-request-list">{(tab === 'pending' ? pending : history).map(item => <li key={item.id}>
      <strong>{tracks.find(track => track.id === item.trackId)?.title ?? item.title}</strong><p>{item.reason}</p>
      <small>{item.status} · Requested {item.requestedAt?.toDate?.().toLocaleString() ?? 'just now'}{item.requestedBy === user?.uid ? ' by you' : ' by another owner'}</small>
      {item.reviewedAt && <small className="manage-audit">Reviewed {item.reviewedAt.toDate().toLocaleString()}{item.reviewedBy === user?.uid ? ' by you' : ' by another owner'}</small>}
      {item.restoredAt && <small className="manage-audit">Restored {item.restoredAt.toDate().toLocaleString()}{item.restoredBy === user?.uid ? ' by you' : ' by another owner'}</small>}
      {item.status === 'pending' && <div className="manage-actions">
        {item.requestedBy === user?.uid ? <><span className="muted">Waiting for a different owner</span>
          <button className="btn btn-ghost" disabled={life.busy || !life.managementReady} onClick={() => act(() => life.decide(item.id, 'cancelled'), 'Request cancelled.')}>Cancel request</button></>
          : <><button className="btn btn-primary" disabled={life.busy || !life.managementReady} onClick={() => act(() => life.decide(item.id, 'approved'), 'Song moved to Obsolete.')}>Approve deletion</button>
            <button className="btn btn-ghost" disabled={life.busy || !life.managementReady} onClick={() => act(() => life.decide(item.id, 'rejected'), 'Request rejected. Song remains active.')}>Reject</button></>}
      </div>}
    </li>)}</ul>}
    {tab === 'pending' && !pending.length && <p>No pending requests.</p>}
  </section>;
}
