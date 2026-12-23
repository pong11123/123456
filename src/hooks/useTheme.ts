import { useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark';
export type ThemeAccent = 'amber' | 'emerald' | 'sky' | 'violet' | 'rose';

export interface ThemePreference {
  mode: ThemeMode;
  accent: ThemeAccent;
}

export interface AccentOption {
  id: ThemeAccent;
  label: string;
  swatch: string;
  darkMeta: string;
}

export const ACCENT_OPTIONS: AccentOption[] = [
  { id: 'amber', label: 'อำพัน', swatch: '#f59e0b', darkMeta: '#0f172a' },
  { id: 'emerald', label: 'เขียว', swatch: '#10b981', darkMeta: '#0c1f1a' },
  { id: 'sky', label: 'ฟ้า', swatch: '#0ea5e9', darkMeta: '#0c1a27' },
  { id: 'violet', label: 'ม่วง', swatch: '#8b5cf6', darkMeta: '#16132b' },
  { id: 'rose', label: 'ชมพู', swatch: '#f43f5e', darkMeta: '#231118' },
];

const STORAGE_KEY = 'luminode_theme_v1';

const DEFAULT_PREF: ThemePreference = {
  mode: 'light',
  accent: 'amber',
};

function readStoredTheme(): ThemePreference {
  if (typeof window === 'undefined') return DEFAULT_PREF;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREF;
    const parsed = JSON.parse(raw) as Partial<ThemePreference>;
    const mode: ThemeMode = parsed.mode === 'dark' ? 'dark' : 'light';
    const validAccent = ACCENT_OPTIONS.some((o) => o.id === parsed.accent)
      ? (parsed.accent as ThemeAccent)
      : 'amber';
    return { mode, accent: validAccent };
  } catch {
    return DEFAULT_PREF;
  }
}

export function applyThemeToDom(pref: ThemePreference) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-mode', pref.mode);
  root.setAttribute('data-theme', pref.accent);
  root.style.colorScheme = pref.mode;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const accentMeta = ACCENT_OPTIONS.find((o) => o.id === pref.accent);
    meta.setAttribute(
      'content',
      pref.mode === 'dark' ? accentMeta?.darkMeta || '#0f172a' : '#0f172a'
    );
  }
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemePreference>(() => readStoredTheme());

  useEffect(() => {
    applyThemeToDom(theme);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  const setMode = (mode: ThemeMode) =>
    setTheme((prev) => ({ ...prev, mode }));

  const setAccent = (accent: ThemeAccent) =>
    setTheme((prev) => ({ ...prev, accent }));

  return {
    theme,
    setMode,
    setAccent,
  };
}
