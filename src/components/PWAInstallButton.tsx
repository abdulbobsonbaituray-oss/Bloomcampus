import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full py-2.5 px-3.5 rounded-xl bg-lavender-50 hover:bg-lavender-100 text-lavender-900 text-xs font-extrabold flex items-center justify-between gap-2 border border-lavender-300 transition-all cursor-pointer"
        title="Install BloomCampus to your phone or laptop home screen"
      >
        <span className="flex items-center gap-2">
          <Download className="w-3.5 h-3.5" />
          <span>Install App to Phone</span>
        </span>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white text-lavender-800 border border-lavender-200">
          Install →
        </span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className="w-full py-2.5 px-3.5 rounded-xl bg-lavender-50 hover:bg-lavender-100 text-lavender-900 text-xs font-extrabold flex items-center justify-between gap-2 border border-lavender-300 transition-all cursor-pointer"
        title="Add BloomCampus to your phone Home Screen"
      >
        <span className="flex items-center gap-2">
          <Smartphone className="w-3.5 h-3.5" />
          <span>{isIOS ? 'Install App on iOS' : 'Add App to Phone'}</span>
        </span>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white text-lavender-800 border border-lavender-200">
          Guide →
        </span>
      </button>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-lavender-200">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-lavender-100 text-lavender-700 flex items-center justify-center">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900">Install BloomCampus App</h3>
                  <p className="text-xs text-slate-500">Works offline like a native mobile app</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-slate-700 bg-cream p-4 rounded-2xl border border-slate-200/80 mb-4">
              <p className="font-bold text-slate-900">On iPhone / iPad (Safari):</p>
              <p>1. Tap the <strong>Share</strong> icon at the bottom of Safari.</p>
              <p>2. Scroll down and select <strong>Add to Home Screen</strong>.</p>
              <hr className="border-slate-200 my-2" />
              <p className="font-bold text-slate-900">On Android / Chrome:</p>
              <p>1. Tap the browser menu (three dots <strong>⋮</strong>).</p>
              <p>2. Tap <strong>Install App</strong> or <strong>Add to Home screen</strong>.</p>
            </div>

            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="w-full rounded-xl bg-lavender-700 hover:bg-lavender-900 py-2.5 text-xs font-bold text-white transition-all"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};

interface OfflineIndicatorProps {
  pendingSyncCount?: number;
  isSyncing?: boolean;
  needsCloudReauth?: boolean;
  onRequestSync?: () => void;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  pendingSyncCount = 0,
  isSyncing = false,
  needsCloudReauth = false,
  onRequestSync,
}) => {
  const isOnline = useOnlineStatus();

  if (isOnline && pendingSyncCount <= 0 && !isSyncing) {
    return null;
  }

  if (!isOnline) {
    return (
      <div className="fixed bottom-20 sm:bottom-4 left-3 right-3 sm:right-auto sm:max-w-md z-40 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg no-print">
        <WifiOff className="w-4 h-4 shrink-0" />
        <span>
          Offline Mode — Period dates &amp; logs save privately on this device
          {pendingSyncCount > 0 ? ` (${pendingSyncCount} queued to upload when internet returns)` : ' and upload automatically when internet returns.'}
        </span>
      </div>
    );
  }

  if (isSyncing) {
    return (
      <div className="fixed bottom-20 sm:bottom-4 left-3 right-3 sm:right-auto sm:max-w-md z-40 flex items-center gap-2 rounded-xl bg-lavender-700 px-3.5 py-2 text-xs font-bold text-white shadow-lg no-print">
        <span className="h-2.5 w-2.5 rounded-full bg-white animate-pulse shrink-0" />
        <span>Back online — Uploading {pendingSyncCount} offline log(s) to your account...</span>
      </div>
    );
  }

  if (pendingSyncCount > 0) {
    return (
      <div className="fixed bottom-20 sm:bottom-4 left-3 right-3 sm:right-auto sm:max-w-md z-40 flex items-center justify-between gap-2.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-lg no-print">
        <span>
          {needsCloudReauth
            ? `Internet connected! Sign in once to upload ${pendingSyncCount} offline period log(s).`
            : `${pendingSyncCount} offline log(s) ready to sync.`}
        </span>
        {onRequestSync && (
          <button
            type="button"
            onClick={onRequestSync}
            className="px-2.5 py-1 rounded-lg bg-white text-emerald-900 font-extrabold text-[11px] hover:bg-emerald-50 shrink-0 cursor-pointer"
          >
            Upload Now →
          </button>
        )}
      </div>
    );
  }

  return null;
};
