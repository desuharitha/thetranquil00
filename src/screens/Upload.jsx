import { useEffect, useRef, useState } from 'react';
import { useCatalog } from '../state/CatalogContext.jsx';
import { inspectAudio, uploadServiceUrl, uploadSong } from '../services/uploads.js';
import { normalizeCategories } from '../services/libraryGroups.js';
import { ManageSongs } from './ManageSongs.jsx';

export function Upload({ tracks = [] }) {
  const catalog = useCatalog();
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [album, setAlbum] = useState('');
  const [tags, setTags] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [uploaded, setUploaded] = useState(null);
  const attempt = useRef(null);
  useEffect(() => {
    if (!busy) return;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [busy]);

  async function submit(event) {
    event.preventDefault();
    if (!catalog.isOwner || !file) return;
    setBusy(true);
    setError('');
    setProgress(0);
    setUploaded(null);
    try {
      if (!attempt.current) {
        const duration = await inspectAudio(file);
        attempt.current = {
          id: 'upload_' + crypto.randomUUID().replaceAll('-', ''),
          metadata: {
            title: title.trim(), album: album.trim(), categories: normalizeCategories(tags.split(',')).slice(0, 12),
            originalName: file.name, size: file.size, duration,
          },
        };
      }
      const recording = await uploadSong({ ...attempt.current, file, onProgress: setProgress });
      catalog.addUploadedRecording(recording);
      setUploaded(recording);
      attempt.current = null;
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  if (!catalog.isOwner) return <div className="empty"><h1>Owner access required</h1><p>Sign in with an owner account to upload a song.</p></div>;
  return <section>
    <header className="page-head"><h1>Upload a song</h1>
      <button className="btn btn-ghost" onClick={() => document.getElementById('manage-songs-title')?.scrollIntoView({ behavior: 'smooth' })}>Manage existing songs</button>
    </header>
    <p className="muted">MP3 or M4A · Up to 25 MiB · Uploaded recordings become publicly playable.</p>
    {!uploadServiceUrl && <p role="status">The upload service is awaiting Cloudflare configuration.</p>}
    <form className="upload-form" onSubmit={submit} onChange={() => { attempt.current = null; setUploaded(null); }}>
      <fieldset disabled={busy}>
        <label>Audio file<input type="file" accept=".mp3,.m4a,audio/mpeg,audio/mp4" required onChange={event => {
          const selected = event.target.files?.[0] ?? null;
          setFile(selected);
          setTitle(selected?.name.replace(/\.[^.]+$/, '') ?? '');
          setError('');
        }} /></label>
        <label>Track title<input value={title} required maxLength={200} onChange={event => setTitle(event.target.value)} /></label>
        <label>Album<input list="upload-albums" value={album} maxLength={100} onChange={event => setAlbum(event.target.value)} /></label>
        <datalist id="upload-albums">{catalog.albumNames.map(name => <option key={name} value={name} />)}</datalist>
        <label>Add an existing master tag<select value="" onChange={event => {
          setTags(normalizeCategories([...tags.split(','), event.target.value]).slice(0, 12).join(', '));
        }}><option value="">Select a tag</option>{catalog.tagNames.map(tag => <option key={tag} value={tag}>{tag}</option>)}</select></label>
        <label>Master tags, separated by commas<input value={tags} maxLength={480} onChange={event => setTags(event.target.value)} /></label>
        <button className="btn btn-primary" disabled={!file || !title.trim() || !uploadServiceUrl || Boolean(uploaded)} type="submit">
          {busy ? 'Uploading…' : error ? 'Retry upload' : 'Upload to R2'}
        </button>
      </fieldset>
    </form>
    {busy && <div role="status"><progress value={progress} max="100" aria-label="Audio upload progress" /> {progress}%{progress === 100 ? ' · Registering recording…' : ''}</div>}
    {error && <p role="alert" className="error">{error}</p>}
    {uploaded && <p role="status">Uploaded {uploaded.title}. <a href="#/library?type=audio">Open Library</a></p>}
    <ManageSongs tracks={tracks} />
  </section>;
}
