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
  if (!catalog.isOwner) return null;
  async function act(fn, message) {
    setError(''); setNotice('');
    try { await fn(); setNotice(message); setSelected(null); setReason(''); }
    catch (failure) { setError(failure.code === 'permission-denied'
      ? 'Permission denied. A different owner must approve, and the updated Firestore rules must be published.' : failure.message); }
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
        <button key={key} className={`pill ${tab === key ? 'is-on' : ''}`} aria-pressed={tab === key} onClick={() => { setTab(key); setSelected(null); }}>{label}</button>)}
    </div>
    {['active', 'obsolete'].includes(tab) && <>
      <label className="manage-search">Search songs<input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
      <p className="muted">{visible.length} songs</p>
      <ul className="manage-song-list">{visible.map(track => {
        const request = pending.find(item => item.trackId === track.id);
        return <li key={track.id}>
          <span><strong>{track.title}</strong><small>{track.artist}</small></span>
          {tab === 'obsolete' ? <button className="btn btn-ghost" disabled={life.busy || !life.managementReady}
            onClick={() => act(() => life.decide(life.lifecycle[track.id].requestId, 'restored'), 'Song restored to the Library.')}>Restore</button>
            : <button className="btn btn-ghost" disabled={life.busy || !life.managementReady || Boolean(request)}
              onClick={() => { setSelected(track); setReason(''); setError(''); }}>{request ? 'Pending approval' : 'Request deletion'}</button>}
        </li>;
      })}</ul>
      {!visible.length && <p>No songs in this view.</p>}
    </>}
    {selected && tab === 'active' && <form key={selected.id} className="upload-form" onSubmit={event => {
      event.preventDefault(); act(() => life.requestDeletion(selected, reason), 'Deletion requested. The song remains active until another owner approves.');
    }}><fieldset disabled={life.busy || !life.managementReady}><legend>Request deletion: {selected.title}</legend>
      <label>Reason<textarea autoFocus required maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></label>
      <button className="btn btn-primary" disabled={!reason.trim()} type="submit">Send deletion request</button>
      <button className="btn btn-ghost" type="button" onClick={() => setSelected(null)}>Cancel</button>
    </fieldset></form>}
    {['pending', 'history'].includes(tab) && <ul className="manage-request-list">{(tab === 'pending' ? pending : history).map(item => <li key={item.id}>
      <strong>{item.title}</strong><p>{item.reason}</p>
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
