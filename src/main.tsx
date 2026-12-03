import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App';
import './styles/globals.css';
import 'sonner/dist/styles.css';
import { RepositoryFactory } from './core/infrastructure/repositories/repository.factory';

RepositoryFactory.setMode('local');

// Dev-only perf harness: `?perf=N` replaces the app with a DataTable of N synthetic invoices,
// so lag can be diagnosed from a plain browser without the Tauri runtime.
const params = new URLSearchParams(window.location.search);
const perfRows = import.meta.env.DEV ? Number(params.get('perf') ?? '') : 0;

if (perfRows > 0) {
  // Lazy import keeps it out of prod bundles.
  import('./dev/PerfHarness').then(({ PerfHarness }) => {
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <PerfHarness rowCount={perfRows} />
      </React.StrictMode>
    );
  });
} else {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
