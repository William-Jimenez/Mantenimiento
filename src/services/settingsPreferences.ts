/**
 * Servicio centralizado de preferencias de interfaz, apariencia y almacenamiento
 * para el centro de Ajustes de la Plataforma de Solicitudes de Mantenimiento.
 */

export type AccentPresetId = 'cobalt' | 'emerald' | 'amber' | 'violet';
export type UiDensity = 'comfortable' | 'compact';
export type DateFormatPreference = 'dmy' | 'iso';
export type TimeFormatPreference = '24h' | '12h';
export type ThemePreference = 'system' | 'dark' | 'light';

export interface UiPreferences {
  themePreference: ThemePreference;
  accent: AccentPresetId;
  density: UiDensity;
  dateFormat: DateFormatPreference;
  timeFormat: TimeFormatPreference;
  showSuccessToasts: boolean;
  showInfoToasts: boolean;
}

export const UI_PREFERENCES_STORAGE_KEY = 'plataforma_mantenimiento_ui_prefs';

export interface AccentPreset {
  id: AccentPresetId;
  labelEs: string;
  labelEn: string;
  primary: string;
  hover: string;
  active: string;
  textDark: string;
  textLight: string;
  soft: string;
  border: string;
}

export const ACCENT_PRESETS: Record<AccentPresetId, AccentPreset> = {
  cobalt: {
    id: 'cobalt',
    labelEs: 'Cobalto Mercury',
    labelEn: 'Mercury Cobalt',
    primary: '#5266eb',
    hover: '#4457d9',
    active: '#394bc6',
    textDark: '#9aa7f7',
    textLight: '#3b4fd4',
    soft: 'rgba(82, 102, 235, 0.14)',
    border: 'rgba(82, 102, 235, 0.36)',
  },
  emerald: {
    id: 'emerald',
    labelEs: 'Esmeralda',
    labelEn: 'Emerald',
    primary: '#1f8a68',
    hover: '#197356',
    active: '#145c45',
    textDark: '#7dd3b6',
    textLight: '#146b4f',
    soft: 'rgba(31, 138, 104, 0.14)',
    border: 'rgba(31, 138, 104, 0.36)',
  },
  amber: {
    id: 'amber',
    labelEs: 'Ámbar Técnico',
    labelEn: 'Technical Amber',
    primary: '#b9771d',
    hover: '#9e6416',
    active: '#825110',
    textDark: '#eab875',
    textLight: '#8a550d',
    soft: 'rgba(185, 119, 29, 0.14)',
    border: 'rgba(185, 119, 29, 0.36)',
  },
  violet: {
    id: 'violet',
    labelEs: 'Índigo Violeta',
    labelEn: 'Violet Indigo',
    primary: '#7559e0',
    hover: '#6247cb',
    active: '#5138b3',
    textDark: '#b8a8fa',
    textLight: '#583ec4',
    soft: 'rgba(117, 89, 224, 0.14)',
    border: 'rgba(117, 89, 224, 0.36)',
  },
};

export const DEFAULT_UI_PREFERENCES: UiPreferences = {
  themePreference: 'dark',
  accent: 'cobalt',
  density: 'comfortable',
  dateFormat: 'dmy',
  timeFormat: '24h',
  showSuccessToasts: true,
  showInfoToasts: true,
};

export function getSavedUiPreferences(): UiPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_UI_PREFERENCES };
  try {
    const raw = localStorage.getItem(UI_PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_UI_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<UiPreferences>;
    return {
      themePreference:
        parsed.themePreference === 'system' ||
        parsed.themePreference === 'dark' ||
        parsed.themePreference === 'light'
          ? parsed.themePreference
          : DEFAULT_UI_PREFERENCES.themePreference,
      accent:
        parsed.accent && parsed.accent in ACCENT_PRESETS
          ? parsed.accent
          : DEFAULT_UI_PREFERENCES.accent,
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      dateFormat: parsed.dateFormat === 'iso' ? 'iso' : 'dmy',
      timeFormat: parsed.timeFormat === '12h' ? '12h' : '24h',
      showSuccessToasts:
        typeof parsed.showSuccessToasts === 'boolean' ? parsed.showSuccessToasts : true,
      showInfoToasts:
        typeof parsed.showInfoToasts === 'boolean' ? parsed.showInfoToasts : true,
    };
  } catch {
    return { ...DEFAULT_UI_PREFERENCES };
  }
}

export function saveUiPreferences(prefs: UiPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(UI_PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function applyVisualPreferences(
  prefs: Pick<UiPreferences, 'accent' | 'density'>,
  activeTheme: 'dark' | 'light'
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const preset = ACCENT_PRESETS[prefs.accent] ?? ACCENT_PRESETS.cobalt;

  root.style.setProperty('--brand-primary', preset.primary);
  root.style.setProperty('--brand-primary-hover', preset.hover);
  root.style.setProperty('--brand-primary-active', preset.active);
  root.style.setProperty(
    '--brand-primary-text',
    activeTheme === 'dark' ? preset.textDark : preset.textLight
  );
  root.style.setProperty('--brand-primary-soft', preset.soft);
  root.style.setProperty('--brand-primary-border', preset.border);
  root.style.setProperty('--brand-accent', preset.primary);

  root.setAttribute('data-density', prefs.density);
}

export interface StorageBreakdownItem {
  key: string;
  labelEs: string;
  labelEn: string;
  bytes: number;
}

export function getLocalStorageReport(): {
  totalBytes: number;
  items: StorageBreakdownItem[];
} {
  if (typeof window === 'undefined') {
    return { totalBytes: 0, items: [] };
  }

  const knownKeys: Array<{ key: string; labelEs: string; labelEn: string }> = [
    {
      key: 'plataforma_mantenimiento_v2',
      labelEs: 'Estado operativo y solicitudes',
      labelEn: 'Operational state & requests',
    },
    {
      key: 'plataforma_mantenimiento_cookie_consent',
      labelEs: 'Consentimiento de cookies',
      labelEn: 'Cookie consent preferences',
    },
    {
      key: UI_PREFERENCES_STORAGE_KEY,
      labelEs: 'Preferencias de interfaz',
      labelEn: 'Interface preferences',
    },
    {
      key: 'plataforma_mantenimiento_theme',
      labelEs: 'Tema visual',
      labelEn: 'Visual theme',
    },
    {
      key: 'plataforma_mantenimiento_lang',
      labelEs: 'Idioma guardado',
      labelEn: 'Saved language',
    },
    {
      key: 'plataforma_mantenimiento_font_size',
      labelEs: 'Tamaño de fuente',
      labelEn: 'Font size',
    },
  ];

  const items: StorageBreakdownItem[] = [];
  let totalBytes = 0;

  try {
    for (const entry of knownKeys) {
      const val = localStorage.getItem(entry.key);
      if (val !== null) {
        const bytes = new Blob([entry.key, val]).size;
        totalBytes += bytes;
        items.push({ ...entry, bytes });
      }
    }
  } catch {
    // ignore
  }

  return { totalBytes, items };
}

export function formatBytesCompact(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
