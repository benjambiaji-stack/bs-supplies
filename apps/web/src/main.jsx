import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { BranchProvider } from './context/BranchContext';
import { UnreadProvider } from './context/UnreadContext';
import './i18n';
import './index.css';
import App from './App';
import Splash from './components/Splash';
import { initSentry, Sentry } from './lib/sentry';

initSentry();

const qc = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } });

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Sentry.ErrorBoundary fallback={({ error }) => (<div className="p-6 text-red-600">Something went wrong: {error.message}</div>)}>
      <QueryClientProvider client={qc}>
        <BrowserRouter>
          <AuthProvider>
            <UnreadProvider>
            <BranchProvider>
              <Splash><App /></Splash>
            </BranchProvider>
            </UnreadProvider>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </Sentry.ErrorBoundary>
  </React.StrictMode>
);

