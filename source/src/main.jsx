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

createRoot(document.getElementById('root')).render(
  <Boundary>
  <HashRouter>
    <DataProvider>
      <App />
    </DataProvider>
  </HashRouter>
  </Boundary>
);
