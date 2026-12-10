import { auth } from './firebase.js';

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
export const uploadServiceUrl = import.meta.env.VITE_UPLOAD_API_URL ?? '';

export function inspectAudio(file) {
  if (!/\.(mp3|m4a)$/i.test(file.name)) return Promise.reject(Error('Choose an MP3 or M4A file.'));
  if (!file.size || file.size > MAX_UPLOAD_BYTES) return Promise.reject(Error('Choose audio up to 25 MiB.'));
  return new Promise((resolve, reject) => {
    const audio = document.createElement('audio');
    const url = URL.createObjectURL(file);
    const finish = (error, duration) => {
      clearTimeout(timeout);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute('src');
      audio.load();
      URL.revokeObjectURL(url);
      if (error) reject(error);
      else resolve(duration);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) finish(Error('Audio duration could not be read.'));
      else finish(null, audio.duration);
    };
    audio.onerror = () => finish(Error('This browser cannot read the selected audio file.'));
    const timeout = setTimeout(() => finish(Error('Reading audio metadata timed out.')), 15000);
    audio.src = url;
  });
}

export async function uploadSong({ id, file, metadata, onProgress }) {
  if (!uploadServiceUrl) throw Error('The owner upload service is awaiting Cloudflare configuration.');
  const account = auth?.currentUser;
  if (!account) throw Error('Sign in with an owner account.');
  const token = await account.getIdToken();
  const url = new URL(uploadServiceUrl);
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') throw Error('The upload service requires HTTPS.');
  url.pathname = '/uploads/' + id;
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url.href);
    xhr.timeout = 300000;
    xhr.setRequestHeader('Authorization', 'Bearer ' + token);
    xhr.setRequestHeader('Content-Type', /\.mp3$/i.test(file.name) ? 'audio/mpeg' : 'audio/mp4');
    xhr.setRequestHeader('X-Upload-Metadata', encodeURIComponent(JSON.stringify(metadata)));
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100));
    };
    xhr.onload = () => {
      let result;
      try { result = JSON.parse(xhr.responseText); }
      catch { reject(Error('The upload service returned an unreadable response. Retry this upload.')); return; }
      if (xhr.status >= 200 && xhr.status < 300) resolve(result.recording);
      else reject(Error(result.error || 'Upload failed. Retry this upload.'));
    };
    xhr.onerror = () => reject(Error('The upload connection failed. Check your network and the service configuration, then retry.'));
    xhr.ontimeout = () => reject(Error('The upload timed out. Retry this same file.'));
    xhr.send(file);
  });
}
