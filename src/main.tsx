import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { UpdateBanner } from './components/UpdateBanner';
import './styles.css';

// TanStack Query v5 assumes "online" at startup and only listens for online/offline
// events. Opening the app in airplane mode fires neither, so seed it from the browser.
// This also stops the rate query from running offline, where the service worker's
// cached API response would otherwise be stamped as freshly fetched.
onlineManager.setOnline(navigator.onLine);

const queryClient = new QueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      <UpdateBanner />
    </QueryClientProvider>
  </StrictMode>,
);
