import React, { useState, useEffect, useCallback } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Download, RefreshCw, X } from 'lucide-react';

const DISMISS_STORAGE_KEY = 'ims_pwa_install_dismissed_at';
const DISMISS_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

const getIsStandalone = () => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true ||
    document.referrer.includes('android-app://')
  );
};

const getWasDismissedRecently = () => {
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const timestamp = Number(raw);
    if (!Number.isFinite(timestamp)) return false;
    return Date.now() - timestamp < DISMISS_TTL_MS;
  } catch {
    return false;
  }
};

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(getIsStandalone);
  const [isDismissed, setIsDismissed] = useState(getWasDismissedRecently);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(display-mode: standalone)');

    const handleDisplayModeChange = (event) => {
      if (event.matches) {
        setIsStandalone(true);
        setDeferredPrompt(null);
      }
    };

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      if (!getIsStandalone()) {
        setDeferredPrompt(event);
      }
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
      setIsInstalling(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleDisplayModeChange);
    } else if (mediaQuery.addListener) {
      mediaQuery.addListener(handleDisplayModeChange);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleDisplayModeChange);
      } else if (mediaQuery.removeListener) {
        mediaQuery.removeListener(handleDisplayModeChange);
      }
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt || isInstalling) return false;
    setIsInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult?.outcome === 'accepted') {
        setDeferredPrompt(null);
        return true;
      }
      return false;
    } catch (error) {
      console.error('PWA install prompt error:', error);
      return false;
    } finally {
      setIsInstalling(false);
    }
  }, [deferredPrompt, isInstalling]);

  const dismissInstall = useCallback(() => {
    setIsDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, []);

  const canInstall = Boolean(deferredPrompt) && !isStandalone && !isDismissed;

  return {
    canInstall,
    isStandalone,
    isInstalling,
    promptInstall,
    dismissInstall
  };
}

export function PWAPrompts({ canInstall, isInstalling, onInstall, onDismissInstall }) {
  const [isUpdating, setIsUpdating] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;

      const checkForUpdates = () => {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        registration.update().catch(() => {});
      };

      const intervalId = window.setInterval(checkForUpdates, 60 * 60 * 1000);
      const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          checkForUpdates();
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);

      return () => {
        window.clearInterval(intervalId);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      };
    },
    onRegisterError(error) {
      console.error('Service Worker registration failed:', error);
    }
  });

  const handleRefreshApp = async () => {
    if (isUpdating) return;
    setIsUpdating(true);
    try {
      await updateServiceWorker(true);
    } catch (error) {
      console.error('Service Worker update failed:', error);
      setIsUpdating(false);
    }
  };

  if (!needRefresh && !canInstall) return null;

  return (
    <div className="fixed bottom-20 md:bottom-5 right-4 left-4 md:left-auto md:max-w-sm z-50 flex flex-col gap-3 pointer-events-none">
      {needRefresh && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto bg-[#064e3b] text-white rounded-2xl shadow-2xl border border-[#d97706]/50 p-4 flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#fef3c7] leading-tight">
              New version available
            </p>
            <p className="text-xs text-[#d1fae5] mt-0.5">
              Refresh to load the latest update safely.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefreshApp}
              disabled={isUpdating}
              className="inline-flex items-center gap-1.5 bg-[#fef3c7] hover:bg-white text-[#064e3b] text-xs font-bold px-3 py-2 rounded-xl shadow-sm transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isUpdating ? 'animate-spin' : ''}`} />
              {isUpdating ? 'Updating...' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              aria-label="Dismiss update notification"
              className="p-1.5 rounded-lg text-[#d1fae5] hover:text-white hover:bg-[#065f46] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {canInstall && (
        <div
          role="dialog"
          aria-label="Install Investment Management System"
          className="pointer-events-auto bg-white rounded-2xl shadow-2xl border border-gray-200 p-4 flex items-center gap-3.5"
        >
          <img
            src="/pwa-192x192.png"
            alt="Investment Management System"
            className="w-11 h-11 rounded-xl shrink-0 shadow-sm border border-gray-100"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-gray-900 leading-tight">
              Install Invest Management
            </p>
            <p className="text-xs text-gray-500 mt-0.5 leading-snug">
              Launch Investment Management System directly in standalone app mode.
            </p>
            <div className="flex items-center gap-2 mt-2.5">
              <button
                type="button"
                onClick={onInstall}
                disabled={isInstalling}
                className="inline-flex items-center gap-1.5 bg-[#064e3b] hover:bg-[#065f46] text-[#fef3c7] text-xs font-bold px-3.5 py-1.5 rounded-lg shadow-sm transition-colors disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                {isInstalling ? 'Installing...' : 'Install App'}
              </button>
              <button
                type="button"
                onClick={onDismissInstall}
                className="text-xs font-semibold text-gray-500 hover:text-gray-800 px-2.5 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
              >
                Not now
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissInstall}
            aria-label="Close install prompt"
            className="self-start p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
