/**
 * SDM ERP — System Theme & Native Android Bar Sync Utility
 * Automatically adapts to phone/OS Light & Dark mode while allowing manual overrides.
 */

export const DEVICE_THEME_PREF_KEY = 'sdm_erp_theme_pref_v1';

const DARK_THEMES = new Set([
  'macos-dark',
  'stadium-cobalt',
  'stadium-emerald',
  'stadium-amber',
  'stadium-crimson',
  'stadium-indigo',
  'stadium-cyan',
  'kamui-dark',
  'amethyst',
]);

export function getSystemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return 'macos-light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'macos-dark'
    : 'macos-light';
}

export function isDarkThemeName(themeName) {
  return DARK_THEMES.has(themeName);
}

export function getDeviceThemePreference() {
  try {
    const saved = localStorage.getItem(DEVICE_THEME_PREF_KEY);
    if (saved) return saved;
  } catch {
    // ignore storage errors
  }
  return 'system';
}

export function saveDeviceThemePreference(pref) {
  try {
    localStorage.setItem(DEVICE_THEME_PREF_KEY, pref || 'system');
  } catch {
    // ignore storage errors
  }
}

export function resolveEffectiveTheme(themePref) {
  if (!themePref || themePref === 'system') {
    return getSystemTheme();
  }
  return themePref;
}

export function applyThemeToDocument(themePref) {
  if (typeof document === 'undefined') return 'macos-light';
  const effective = resolveEffectiveTheme(themePref);
  const isDark = isDarkThemeName(effective);

  document.documentElement.setAttribute('data-theme', effective);
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';

  const bgHex = isDark ? '#161617' : '#F5F5F7';
  let metaTheme = document.querySelector('meta[name="theme-color"]');
  if (!metaTheme) {
    metaTheme = document.createElement('meta');
    metaTheme.setAttribute('name', 'theme-color');
    document.head.appendChild(metaTheme);
  }
  metaTheme.setAttribute('content', bgHex);

  // Sync native Android status & navigation bars when running inside the APK
  try {
    if (window.SDMNativeTheme && typeof window.SDMNativeTheme.setSystemBars === 'function') {
      window.SDMNativeTheme.setSystemBars(isDark);
    }
  } catch {
    // ignore on web
  }

  return effective;
}

export function subscribeSystemThemeChange(callback) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const handler = () => callback(mq.matches ? 'macos-dark' : 'macos-light');
  if (mq.addEventListener) {
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }
  mq.addListener(handler);
  return () => mq.removeListener(handler);
}
