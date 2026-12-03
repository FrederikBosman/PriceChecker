import { useRegisterSW } from 'virtual:pwa-register/react';

const UPDATE_CHECK_MS = 60 * 60 * 1000;

/** Shows "Update available — reload" when a new service worker is waiting. */
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Installed PWAs can stay open for days; check for a new deploy hourly.
      if (registration) {
        setInterval(() => {
          if (navigator.onLine) void registration.update();
        }, UPDATE_CHECK_MS);
      }
    },
  });

  if (!needRefresh) return null;

  return (
    <div className="update-banner" role="alert">
      <span>Update available</span>
      <button
        type="button"
        className="btn btn-small btn-primary"
        onClick={() => void updateServiceWorker(true)}
      >
        Reload
      </button>
      <button
        type="button"
        className="icon-btn"
        aria-label="Dismiss update"
        onClick={() => setNeedRefresh(false)}
      >
        ×
      </button>
    </div>
  );
}
