import { useEffect, useState } from 'react';

// Stored as a raw string ('light' | 'dark'); absent means "follow the phone".
// index.html reads the same key before first paint — keep them in sync.
const THEME_KEY = 'tradeease_theme';
const CHANGE_EVENT = 'tradeease-theme-change';

// Status-bar colours; must match --bg-primary in main.css.
export const THEME_COLORS = { dark: '#0a0f1d', light: '#f2f4f8' };

function systemPrefersLight() {
  return !!window.matchMedia?.('(prefers-color-scheme: light)').matches;
}

export function getThemePref() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

export function resolveTheme(pref = getThemePref()) {
  if (pref === 'light' || pref === 'dark') return pref;
  return systemPrefersLight() ? 'light' : 'dark';
}

export function applyTheme(pref = getThemePref()) {
  const root = document.documentElement;
  if (pref === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', pref);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLORS[resolveTheme(pref)]);
}

export function setThemePref(pref) {
  try {
    if (pref === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
  } catch {
    // Storage blocked: theme still applies for this visit.
  }
  applyTheme(pref);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

// Call once at startup: applies the theme and follows OS changes in "system" mode.
export function initTheme() {
  applyTheme();
  const media = window.matchMedia?.('(prefers-color-scheme: light)');
  const onSystemChange = () => {
    if (getThemePref() === 'system') {
      applyTheme('system');
      window.dispatchEvent(new Event(CHANGE_EVENT));
    }
  };
  if (media?.addEventListener) media.addEventListener('change', onSystemChange);
  else media?.addListener?.(onSystemChange);
}

export function useTheme() {
  const read = () => ({ pref: getThemePref(), resolved: resolveTheme() });
  const [state, setState] = useState(read);
  useEffect(() => {
    const sync = () => setState(read());
    window.addEventListener(CHANGE_EVENT, sync);
    return () => window.removeEventListener(CHANGE_EVENT, sync);
  }, []);
  return state;
}
