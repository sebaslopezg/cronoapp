const STORAGE_KEY = 'cronoapp_theme';

export const THEME_COLOR_PRESETS = [
  { name: 'Azul', hex: '#2563EB' },
  { name: 'Índigo', hex: '#4F46E5' },
  { name: 'Violeta', hex: '#7C3AED' },
  { name: 'Esmeralda', hex: '#059669' },
  { name: 'Cian', hex: '#0891B2' },
  { name: 'Ámbar', hex: '#D97706' },
  { name: 'Rosa', hex: '#DB2777' },
  { name: 'Carmesí', hex: '#DC2626' },
];

export function loadThemeSettings() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { mode: 'light', primaryColor: '#2563EB', timeFormat: '12h' };
    const parsed = JSON.parse(raw);
    return {
      mode: parsed.mode === 'dark' ? 'dark' : 'light',
      primaryColor: /^#[0-9a-fA-F]{6}$/.test(parsed.primaryColor) ? parsed.primaryColor : '#2563EB',
      timeFormat: parsed.timeFormat === '24h' ? '24h' : '12h',
    };
  } catch {
    return { mode: 'light', primaryColor: '#2563EB', timeFormat: '12h' };
  }
}

export function applyThemeSettings({ mode, primaryColor, timeFormat = '12h' }) {
  const root = document.documentElement;
  const isDark = mode === 'dark';
  root.classList.toggle('dark', isDark);
  root.style.setProperty('--primary', primaryColor);
  root.style.colorScheme = isDark ? 'dark' : 'light';
  root.style.backgroundColor = isDark ? '#020617' : '#f8fafc';

  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  if (metaScheme) {
    metaScheme.setAttribute('content', isDark ? 'dark' : 'light');
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', isDark ? '#020617' : '#f8fafc');
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode, primaryColor, timeFormat }));
  } catch {
    // Ignore storage quota errors
  }
}
