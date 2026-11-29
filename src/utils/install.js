import { useEffect, useState } from 'react';

// Imported from main.jsx so the listener exists before Chrome fires
// `beforeinstallprompt` (which can happen before Home has loaded).
const DISMISS_KEY = 'tradeease_install_dismissed';
const DISMISS_DAYS = 14;
const CHANGE_EVENT = 'tradeease-install-change';

let deferredPrompt = null;

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault(); // we show our own button instead of the mini-infobar
  deferredPrompt = event;
  window.dispatchEvent(new Event(CHANGE_EVENT));
});

window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  window.dispatchEvent(new Event(CHANGE_EVENT));
});

function isStandalone() {
  return (
    !!window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true ||
    !!window.Capacitor?.isNativePlatform?.()
  );
}

function isIosSafari() {
  const ua = window.navigator.userAgent;
  const iOS = /iphone|ipad|ipod/i.test(ua) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  // Other iOS browsers (Chrome = CriOS, Firefox = FxiOS) can't add to home screen the same way.
  return iOS && /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
}

function isDismissed() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return at > 0 && Date.now() - at < DISMISS_DAYS * 864e5;
  } catch {
    return false;
  }
}

// 'prompt'  → Android/desktop Chrome: we can open the install dialog.
// 'ios'     → iPhone Safari: show "Share → Add to Home Screen" steps.
// null      → already installed, dismissed recently, or not installable.
function currentMode() {
  if (isStandalone() || isDismissed()) return null;
  if (deferredPrompt) return 'prompt';
  if (isIosSafari()) return 'ios';
  return null;
}

export function dismissInstall() {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export async function promptInstall() {
  if (!deferredPrompt) return 'unavailable';
  const promptEvent = deferredPrompt;
  deferredPrompt = null; // a prompt event can only be used once
  promptEvent.prompt();
  const { outcome } = await promptEvent.userChoice;
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return outcome;
}

export function useInstallMode() {
  const [mode, setMode] = useState(currentMode);
  useEffect(() => {
    const sync = () => setMode(currentMode());
    window.addEventListener(CHANGE_EVENT, sync);
    return () => window.removeEventListener(CHANGE_EVENT, sync);
  }, []);
  return mode;
}
