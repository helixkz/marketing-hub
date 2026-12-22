import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { DataProvider } from './store';
import App from './App';
import './styles.css';

class Boundary extends React.Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div style={{ maxWidth: 640, margin: '60px auto', padding: 24, fontFamily: 'system-ui', lineHeight: 1.5 }}>
        <h1 style={{ fontSize: 24 }}>Что-то пошло не так</h1>
        <p>Сайт не смог открыться. Пришлите этот текст разработчику:</p>
        <pre style={{ background: '#F2F4F7', padding: 12, borderRadius: 8, whiteSpace: 'pre-wrap' }}>{String(this.state.err && (this.state.err.stack || this.state.err))}</pre>
        <button onClick={() => { localStorage.removeItem('helix-hub-data-v1'); location.reload(); }}>Сбросить данные этого браузера и перезагрузить</button>
      </div>
    );
  }
}

// Браузер предлагает установку один раз и рано — запоминаем, кнопка «Установить» будет в личном кабинете
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__installPrompt = e; window.dispatchEvent(new Event('hub-install-ready')); });
// Установка как приложение: сервис-воркер работает только по https (GitHub Pages) и на localhost
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

createRoot(document.getElementById('root')).render(
  <Boundary>
  <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <DataProvider>
      <App />
    </DataProvider>
  </HashRouter>
  </Boundary>
);
