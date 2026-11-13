import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { enableAudioPreview } from './services/audioPreview.js';
import './styles/app.css';

const batchPreview = location.pathname === import.meta.env.BASE_URL + 'library-test.html' ||
  (import.meta.env.DEV && new URLSearchParams(location.search).has('audio-batch'));
if (batchPreview || import.meta.env.VITE_AUDIO_PREVIEW === '1' ||
    location.pathname === import.meta.env.BASE_URL + 'audio.html' ||
    (import.meta.env.DEV && new URLSearchParams(location.search).has('audio-preview'))) {
  enableAudioPreview({ batch: batchPreview });
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
