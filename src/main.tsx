import { Component, StrictMode, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { seedDatabase } from './db';
import './styles.css';

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <main className="container" style={{ padding: '64px 24px' }}>
          <h1 style={{ marginBottom: '12px' }}>Something went wrong</h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>
            {this.state.error.message}
          </p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => window.location.reload()}
          >
            Reload Spottr
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}

function Root() {
  const [storageError, setStorageError] = useState<string | null>(null);
  const [storagePersisted, setStoragePersisted] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;

    void seedDatabase().catch((err: unknown) => {
      if (!active) return;
      setStorageError(
        err instanceof Error
          ? err.message
          : 'IndexedDB is blocked in this browser window (for example, private browsing mode).'
      );
    });

    if (navigator.storage?.persist) {
      void navigator.storage
        .persist()
        .then((persisted) => {
          if (active) setStoragePersisted(persisted);
        })
        .catch(() => {
          if (active) setStoragePersisted(null);
        });
    }

    return () => {
      active = false;
    };
  }, []);

  return (
    <AppErrorBoundary>
      <App storageError={storageError} storagePersisted={storagePersisted} />
    </AppErrorBoundary>
  );
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <Root />
    </StrictMode>
  );
}
