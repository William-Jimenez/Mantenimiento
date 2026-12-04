import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  Cookie,
  Database,
  Download,
  Globe,
  Info,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { OutlineButton, PrimaryButton } from './CommonUI';
import {
  buildCookiePreferences,
  COOKIE_CONSENT_UPDATED_EVENT,
  CookiePreferences,
  getSavedCookiePreferences,
  saveCookiePreferences,
  syncThirdPartyScripts,
} from '../services/cookieConsent';
import { openLegalDocumentModal } from './LegalDocumentsModal';
import { ETIQUETA_PERFIL } from '../services/domainRules';
import {
  ACCENT_PRESETS,
  AccentPresetId,
  DEFAULT_UI_PREFERENCES,
  formatBytesCompact,
  getLocalStorageReport,
  ThemePreference,
} from '../services/settingsPreferences';

export const OPEN_SETTINGS_MODAL_EVENT = 'open-settings-modal';

export function openSettingsModal(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_SETTINGS_MODAL_EVENT));
}

export function SettingsButton({ className = '' }: { className?: string }) {
  const { language } = useApp();
  const isEs = language === 'es';
  const label = isEs ? 'Ajustes' : 'Settings';

  return (
    <button
      type="button"
      data-testid="settings-open-btn"
      onClick={() => openSettingsModal()}
      aria-label={isEs ? 'Abrir centro de ajustes' : 'Open settings center'}
      title={label}
      className={`inline-flex items-center gap-1.5 px-3 h-[40px] rounded-[40px] border border-[var(--border-subtle)] bg-transparent hover:bg-[var(--bg-subtle)] text-[12px] font-[480] text-[var(--text-primary)] transition-[background-color,border-color] duration-150 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] focus-visible:outline-offset-2 shrink-0 ${className}`}
    >
      <Settings className="w-[15px] h-[15px] text-[var(--text-secondary)] shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

type SettingsSectionId =
  | 'general'
  | 'apariencia'
  | 'cuenta'
  | 'notificaciones'
  | 'privacidad'
  | 'datos'
  | 'acerca';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
  testId?: string;
}

function ToggleSwitch({ checked, onChange, ariaLabel, disabled = false, testId }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      data-testid={testId}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] focus-visible:outline-offset-2 ${
        disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
      } ${
        checked
          ? 'bg-[var(--brand-primary)] border-[var(--brand-primary)]'
          : 'bg-[var(--bg-subtle)] border-[var(--border-default)]'
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-150 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function SettingsModal() {
  const {
    theme,
    setTheme,
    language,
    setLanguage,
    fontSize,
    setFontSize,
    increaseFontSize,
    decreaseFontSize,
    resetFontSize,
    uiPreferences,
    updateUiPreferences,
    currentUser,
    currentEmpleado,
    isAdmin,
    iaHabilitada,
    setIaHabilitada,
    solicitudes,
    recursos,
    extendSession,
    logout,
    navigate,
    pushToast,
    resetDemoData,
  } = useApp();

  const [open, setOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<SettingsSectionId>('general');
  const [confirmResetDemo, setConfirmResetDemo] = useState(false);

  const [savedCookies, setSavedCookies] = useState<CookiePreferences | null>(() =>
    getSavedCookiePreferences()
  );
  const [analyticsEnabled, setAnalyticsEnabled] = useState<boolean>(
    () => getSavedCookiePreferences()?.analytics ?? false
  );
  const [functionalEnabled, setFunctionalEnabled] = useState<boolean>(
    () => getSavedCookiePreferences()?.functional ?? false
  );
  const [marketingEnabled, setMarketingEnabled] = useState<boolean>(
    () => getSavedCookiePreferences()?.marketing ?? false
  );
  const [cookiesSavedNotice, setCookiesSavedNotice] = useState(false);
  const [storageVersionTick, setStorageVersionTick] = useState(0);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const isEs = language === 'es';
  const isDark = theme === 'dark';

  useEffect(() => {
    const handleOpen = () => {
      const current = getSavedCookiePreferences();
      setSavedCookies(current);
      setAnalyticsEnabled(current?.analytics ?? false);
      setFunctionalEnabled(current?.functional ?? false);
      setMarketingEnabled(current?.marketing ?? false);
      setCookiesSavedNotice(false);
      setConfirmResetDemo(false);
      setStorageVersionTick((t) => t + 1);
      setOpen(true);
    };

    const handleConsentUpdated = (event: Event) => {
      const prefs = (event as CustomEvent<CookiePreferences>).detail;
      if (!prefs) return;
      setSavedCookies(prefs);
      setAnalyticsEnabled(prefs.analytics);
      setFunctionalEnabled(prefs.functional);
      setMarketingEnabled(prefs.marketing);
    };

    window.addEventListener(OPEN_SETTINGS_MODAL_EVENT, handleOpen);
    window.addEventListener(COOKIE_CONSENT_UPDATED_EVENT, handleConsentUpdated);
    return () => {
      window.removeEventListener(OPEN_SETTINGS_MODAL_EVENT, handleOpen);
      window.removeEventListener(COOKIE_CONSENT_UPDATED_EVENT, handleConsentUpdated);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      dialogRef.current?.focus({ preventScroll: true });
    }, 10);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, [open]);

  const storageReport = useMemo(() => {
    void storageVersionTick;
    return getLocalStorageReport();
  }, [storageVersionTick, open, theme, language, fontSize, uiPreferences]);

  const cookiesDirty =
    analyticsEnabled !== (savedCookies?.analytics ?? false) ||
    functionalEnabled !== (savedCookies?.functional ?? false) ||
    marketingEnabled !== (savedCookies?.marketing ?? false);

  const handleThemePreference = (pref: ThemePreference) => {
    updateUiPreferences({ themePreference: pref });
    if (pref === 'system') {
      const prefersLight =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-color-scheme: light)').matches;
      setTheme(prefersLight ? 'light' : 'dark');
    } else {
      setTheme(pref);
    }
  };

  const handleSaveCookies = () => {
    const prefs = buildCookiePreferences({
      analytics: analyticsEnabled,
      functional: functionalEnabled,
      marketing: marketingEnabled,
    });
    saveCookiePreferences(prefs);
    syncThirdPartyScripts(prefs);
    setSavedCookies(prefs);
    setCookiesSavedNotice(true);
    setStorageVersionTick((t) => t + 1);
    window.setTimeout(() => setCookiesSavedNotice(false), 2600);
  };

  const handleExportBackup = () => {
    try {
      const payload = {
        exportedAt: new Date().toISOString(),
        application: 'Plataforma de Solicitudes de Mantenimiento',
        uiPreferences,
        theme,
        language,
        fontSize,
        cookiePreferences: getSavedCookiePreferences(),
        localStorageBreakdown: storageReport.items,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mantenimiento-ajustes-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      pushToast(
        'exito',
        isEs ? 'Respaldo de configuración exportado en JSON.' : 'Settings backup exported as JSON.'
      );
    } catch {
      pushToast(
        'error',
        isEs ? 'No se pudo generar el archivo de respaldo.' : 'Could not export backup file.'
      );
    }
  };

  const handleResetVisualPreferences = () => {
    updateUiPreferences({ ...DEFAULT_UI_PREFERENCES });
    setTheme('dark');
    setLanguage('es');
    setFontSize(16);
    setStorageVersionTick((t) => t + 1);
    pushToast('exito', isEs ? 'Preferencias visuales restablecidas.' : 'Visual preferences reset.');
  };

  const handleConfirmResetDemo = () => {
    resetDemoData();
    setConfirmResetDemo(false);
    setOpen(false);
    pushToast(
      'aviso',
      isEs ? 'Datos locales restablecidos al estado inicial.' : 'Local demo data reset.'
    );
  };

  if (!open) return null;

  const sections: Array<{
    id: SettingsSectionId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'general', label: isEs ? 'General' : 'General', icon: SlidersHorizontal },
    { id: 'apariencia', label: isEs ? 'Apariencia' : 'Appearance', icon: Palette },
    { id: 'cuenta', label: isEs ? 'Cuenta y sesión' : 'Account & session', icon: UserCheck },
    { id: 'notificaciones', label: isEs ? 'Notificaciones' : 'Notifications', icon: Bell },
    { id: 'privacidad', label: isEs ? 'Privacidad y seguridad' : 'Privacy & security', icon: ShieldCheck },
    { id: 'datos', label: isEs ? 'Datos y almacenamiento' : 'Data & storage', icon: Database },
    { id: 'acerca', label: isEs ? 'Acerca de' : 'About', icon: Info },
  ];

  const fontScalePct = Math.round((fontSize / 16) * 100);
  const sampleDatePreview =
    uiPreferences.dateFormat === 'iso' ? '2026-12-04' : '04/12/2026';
  const sampleTimePreview = uiPreferences.timeFormat === '12h' ? '02:30 PM' : '14:30';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-[var(--bg-overlay)] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        data-testid="settings-modal-content"
        className="animate-ds-enter w-full max-w-[960px] h-[min(88vh,700px)] surface-elevated border border-[var(--border-subtle)] rounded-[14px] overflow-hidden flex flex-col outline-none"
      >
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span
              aria-hidden="true"
              className="w-9 h-9 rounded-[10px] bg-[var(--brand-primary-soft)] border border-[var(--brand-primary-border)] flex items-center justify-center text-[var(--brand-primary-text)] shrink-0"
            >
              <Settings className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="settings-modal-title"
                className="text-[17px] sm:text-[18px] leading-[1.2] font-[520] text-[var(--text-primary)] truncate"
              >
                {isEs ? 'Centro de Ajustes' : 'Settings Center'}
              </h2>
              <p className="text-[12px] text-[var(--text-muted)] truncate">
                {isEs
                  ? 'Plataforma de Solicitudes de Mantenimiento · Preferencias y control'
                  : 'Maintenance Request Platform · Preferences & control'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={isEs ? 'Cerrar ajustes' : 'Close settings'}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Body: Left Rail (Desktop) + Scrollable Tabs (Mobile) + Content */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {/* Mobile Horizontal Section Tabs */}
          <nav
            aria-label={isEs ? 'Categorías de ajustes' : 'Settings categories'}
            className="md:hidden flex items-center gap-1.5 px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] overflow-x-auto no-scrollbar shrink-0"
          >
            {sections.map((sec) => {
              const Icon = sec.icon;
              const selected = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  data-testid={`settings-nav-${sec.id}`}
                  onClick={() => setActiveSection(sec.id)}
                  aria-current={selected ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-[12px] font-[480] whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                    selected
                      ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary-text)] border border-[var(--brand-primary-border)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{sec.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Desktop Sidebar Navigation */}
          <aside
            aria-label={isEs ? 'Categorías de ajustes' : 'Settings categories'}
            className="hidden md:flex md:w-[235px] flex-col justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 shrink-0"
          >
            <nav className="space-y-1">
              {sections.map((sec) => {
                const Icon = sec.icon;
                const selected = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    data-testid={`settings-sidebar-${sec.id}`}
                    onClick={() => setActiveSection(sec.id)}
                    aria-current={selected ? 'page' : undefined}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-[13px] font-[480] text-left cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary-text)] border border-[var(--brand-primary-border)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]/70 border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{sec.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="px-2.5 pt-3 border-t border-[var(--border-subtle)] text-[11.5px] text-[var(--text-muted)] space-y-1">
              <div className="flex items-center justify-between">
                <span>{isEs ? 'Almacenamiento local' : 'Local storage'}</span>
                <span className="tabular-nums text-[var(--text-secondary)]">
                  {formatBytesCompact(storageReport.totalBytes)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{isEs ? 'Estado' : 'Status'}</span>
                <span className="text-[var(--status-success-text)]">
                  {isEs ? 'Sincronizado' : 'Synced'}
                </span>
              </div>
            </div>
          </aside>

          {/* Main Content Pane */}
          <main className="flex-1 min-w-0 overflow-y-auto p-5 sm:p-6 bg-[var(--bg-surface)] space-y-5">
            {/* A. GENERAL */}
            {activeSection === 'general' && (
              <div className="space-y-5" data-testid="settings-section-general">
                <div className="border-b border-[var(--border-subtle)] pb-3">
                  <h3 className="text-[16px] font-[520] text-[var(--text-primary)]">
                    {isEs ? 'Configuración general' : 'General settings'}
                  </h3>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">
                    {isEs
                      ? 'Idioma de la interfaz, formatos regionales y comportamiento operativo.'
                      : 'Interface language, regional formats and operational behavior.'}
                  </p>
                </div>

                {/* Idioma */}
                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-[13.5px] font-[500] text-[var(--text-primary)]">
                      <Globe className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                      <span>{isEs ? 'Idioma de la interfaz' : 'Interface language'}</span>
                    </div>
                    <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                      {isEs
                        ? 'Aplica de inmediato a menús, vistas y mensajes.'
                        : 'Applies immediately to menus, views and labels.'}
                    </p>
                  </div>
                  <div
                    role="group"
                    aria-label={isEs ? 'Selector de idioma' : 'Language selector'}
                    className="inline-flex rounded-[9px] border border-[var(--border-subtle)] p-1 bg-[var(--bg-surface)] shrink-0"
                  >
                    <button
                      type="button"
                      data-testid="settings-lang-es"
                      aria-pressed={isEs}
                      onClick={() => setLanguage('es')}
                      className={`px-3 py-1.5 rounded-[7px] text-[12px] font-[480] cursor-pointer transition-colors ${
                        isEs
                          ? 'bg-[var(--brand-primary)] text-white'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      Español
                    </button>
                    <button
                      type="button"
                      data-testid="settings-lang-en"
                      aria-pressed={!isEs}
                      onClick={() => setLanguage('en')}
                      className={`px-3 py-1.5 rounded-[7px] text-[12px] font-[480] cursor-pointer transition-colors ${
                        !isEs
                          ? 'bg-[var(--brand-primary)] text-white'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      English
                    </button>
                  </div>
                </div>

                {/* Formatos de Fecha y Hora */}
                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-[13.5px] font-[500] text-[var(--text-primary)]">
                        {isEs ? 'Formato de fecha y hora' : 'Date & time format'}
                      </p>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {isEs ? 'Vista previa:' : 'Preview:'}{' '}
                        <span className="font-mono text-[var(--text-primary)]">
                          {sampleDatePreview} · {sampleTimePreview}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <select
                        aria-label={isEs ? 'Formato de fecha' : 'Date format'}
                        value={uiPreferences.dateFormat}
                        onChange={(e) =>
                          updateUiPreferences({
                            dateFormat: e.target.value === 'iso' ? 'iso' : 'dmy',
                          })
                        }
                        className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12.5px] text-[var(--text-primary)] cursor-pointer"
                      >
                        <option value="dmy">DD/MM/YYYY (CO)</option>
                        <option value="iso">YYYY-MM-DD (ISO)</option>
                      </select>

                      <select
                        aria-label={isEs ? 'Formato de hora' : 'Time format'}
                        value={uiPreferences.timeFormat}
                        onChange={(e) =>
                          updateUiPreferences({
                            timeFormat: e.target.value === '12h' ? '12h' : '24h',
                          })
                        }
                        className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12.5px] text-[var(--text-primary)] cursor-pointer"
                      >
                        <option value="24h">24 horas</option>
                        <option value="12h">12 horas (AM/PM)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Comportamiento IA (Real, solo para Administrador) */}
                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[13.5px] font-[500] text-[var(--text-primary)]">
                      <Sparkles className="w-4 h-4 text-[var(--brand-primary-text)] shrink-0" aria-hidden="true" />
                      <span>{isEs ? 'Clasificación asistida por IA' : 'AI-assisted triage'}</span>
                    </div>
                    <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                      {isAdmin
                        ? isEs
                          ? 'Habilita o pausa la generación de análisis automáticos al crear solicitudes.'
                          : 'Enable or pause automatic analysis generation on new requests.'
                        : isEs
                        ? `Estado actual: ${iaHabilitada ? 'Activa' : 'Pausada'} (gestionado por Administrador).`
                        : `Current status: ${iaHabilitada ? 'Active' : 'Paused'} (managed by Administrator).`}
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={iaHabilitada}
                    disabled={!isAdmin}
                    ariaLabel={isEs ? 'Activar o pausar clasificación IA' : 'Toggle AI triage'}
                    onChange={(next) => {
                      setIaHabilitada(next);
                      pushToast(
                        'exito',
                        next
                          ? isEs
                            ? 'Clasificación IA activada.'
                            : 'AI triage enabled.'
                          : isEs
                          ? 'Clasificación IA pausada.'
                          : 'AI triage paused.'
                      );
                    }}
                  />
                </div>
              </div>
            )}

            {/* B. APARIENCIA */}
            {activeSection === 'apariencia' && (
              <div className="space-y-5" data-testid="settings-section-apariencia">
                <div className="border-b border-[var(--border-subtle)] pb-3">
                  <h3 className="text-[16px] font-[520] text-[var(--text-primary)]">
                    {isEs ? 'Apariencia y accesibilidad visual' : 'Appearance & visual accessibility'}
                  </h3>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">
                    {isEs
                      ? 'Personaliza el tema, color de acento, densidad y tamaño de lectura.'
                      : 'Customize theme, accent color, density and reading size.'}
                  </p>
                </div>

                {/* Tema: Sistema / Claro / Oscuro */}
                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[13.5px] font-[500] text-[var(--text-primary)]">
                        {isEs ? 'Modo de tema' : 'Theme mode'}
                      </p>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {isEs ? 'Elige Claro, Oscuro o el tema de tu sistema.' : 'Choose Light, Dark or System.'}
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={isDark}
                      testId="settings-theme-switch"
                      ariaLabel={isEs ? 'Alternar modo oscuro o claro' : 'Toggle dark or light mode'}
                      onChange={(nextDark) => handleThemePreference(nextDark ? 'dark' : 'light')}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'system', label: isEs ? 'Sistema' : 'System', icon: Monitor },
                        { id: 'light', label: isEs ? 'Claro' : 'Light', icon: Sun },
                        { id: 'dark', label: isEs ? 'Oscuro' : 'Dark', icon: Moon },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = uiPreferences.themePreference === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleThemePreference(opt.id)}
                          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-[9px] border text-[12.5px] font-[480] cursor-pointer transition-colors ${
                            active
                              ? 'bg-[var(--brand-primary-soft)] border-[var(--brand-primary)] text-[var(--brand-primary-text)]'
                              : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Color de acento */}
                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
                  <div>
                    <p className="text-[13.5px] font-[500] text-[var(--text-primary)]">
                      {isEs ? 'Color de acento' : 'Accent color'}
                    </p>
                    <p className="text-[12px] text-[var(--text-secondary)]">
                      {isEs
                        ? 'Se aplica a botones principales, estados activos e indicadores.'
                        : 'Applied to primary buttons, active states and indicators.'}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(Object.keys(ACCENT_PRESETS) as AccentPresetId[]).map((presetKey) => {
                      const preset = ACCENT_PRESETS[presetKey];
                      const selected = uiPreferences.accent === presetKey;
                      return (
                        <button
                          key={presetKey}
                          type="button"
                          data-testid={`settings-accent-${presetKey}`}
                          onClick={() => updateUiPreferences({ accent: presetKey })}
                          className={`flex items-center gap-2 px-3 py-2 rounded-[9px] border text-[12px] font-[480] cursor-pointer transition-colors ${
                            selected
                              ? 'border-[var(--brand-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="w-3.5 h-3.5 rounded-full shrink-0"
                            style={{ backgroundColor: preset.primary }}
                          />
                          <span className="truncate">{isEs ? preset.labelEs : preset.labelEn}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Densidad y Tamaño de letra */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2.5">
                    <p className="text-[13.5px] font-[500] text-[var(--text-primary)]">
                      {isEs ? 'Densidad' : 'Density'}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {(['comfortable', 'compact'] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => updateUiPreferences({ density: d })}
                          className={`py-1.5 px-2.5 rounded-[8px] border text-[12px] font-[480] cursor-pointer transition-colors ${
                            uiPreferences.density === d
                              ? 'bg-[var(--brand-primary-soft)] border-[var(--brand-primary)] text-[var(--brand-primary-text)]'
                              : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {d === 'comfortable'
                            ? isEs
                              ? 'Cómoda'
                              : 'Comfortable'
                            : isEs
                            ? 'Compacta'
                            : 'Compact'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[13.5px] font-[500] text-[var(--text-primary)]">
                        {isEs ? 'Tamaño de letra' : 'Font size'}
                      </p>
                      <span className="text-[12px] tabular-nums text-[var(--text-muted)]">
                        {fontScalePct}% ({fontSize}px)
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <OutlineButton
                        type="button"
                        data-testid="settings-font-decrease"
                        onClick={decreaseFontSize}
                        disabled={fontSize <= 14}
                        className="!min-h-[32px] !py-1 !px-2.5 !text-[12px] flex-1"
                      >
                        A-
                      </OutlineButton>
                      <OutlineButton
                        type="button"
                        data-testid="settings-font-reset"
                        onClick={resetFontSize}
                        className="!min-h-[32px] !py-1 !px-2.5 !text-[12px] flex-1"
                      >
                        100%
                      </OutlineButton>
                      <OutlineButton
                        type="button"
                        data-testid="settings-font-increase"
                        onClick={increaseFontSize}
                        disabled={fontSize >= 20}
                        className="!min-h-[32px] !py-1 !px-2.5 !text-[12px] flex-1"
                      >
                        A+
                      </OutlineButton>
                    </div>
                  </div>
                </div>

                {/* Previsualización en vivo */}
                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2">
                  <p className="text-[11.5px] uppercase tracking-[0.06em] font-[500] text-[var(--text-muted)]">
                    {isEs ? 'Vista previa en vivo' : 'Live preview'}
                  </p>
                  <div className="surface-card p-3.5 border border-[var(--border-subtle)] flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[13.5px] font-[500] text-[var(--text-primary)]">
                        SOL-2026-004 · {isEs ? 'Compresor Industrial A2' : 'Industrial Compressor A2'}
                      </p>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {sampleDatePreview} · {sampleTimePreview}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-[40px] bg-[var(--brand-primary)] text-white text-[11.5px] font-[480] shrink-0">
                      {isEs ? 'En revisión' : 'In review'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* C. CUENTA Y SESIÓN */}
            {activeSection === 'cuenta' && (
              <div className="space-y-5" data-testid="settings-section-cuenta">
                <div className="border-b border-[var(--border-subtle)] pb-3">
                  <h3 className="text-[16px] font-[520] text-[var(--text-primary)]">
                    {isEs ? 'Cuenta y sesión activa' : 'Account & active session'}
                  </h3>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">
                    {isEs
                      ? 'Información real de tu perfil autenticado y control de seguridad de sesión.'
                      : 'Real profile details and active session controls.'}
                  </p>
                </div>

                {currentUser && currentEmpleado ? (
                  <>
                    <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-[15px] font-[520] text-[var(--text-primary)]">
                            {currentEmpleado.nombres} {currentEmpleado.apellidos}
                          </p>
                          <p className="text-[12.5px] text-[var(--text-secondary)]">
                            {currentEmpleado.correo}
                          </p>
                        </div>
                        <span className="px-3 py-1 rounded-[40px] bg-[var(--brand-primary-soft)] border border-[var(--brand-primary-border)] text-[var(--brand-primary-text)] text-[12px] font-[480]">
                          {ETIQUETA_PERFIL[currentUser.perfil]}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)] text-[12.5px]">
                        <div>
                          <span className="text-[var(--text-muted)] block">
                            {isEs ? 'Documento' : 'Document ID'}
                          </span>
                          <span className="text-[var(--text-primary)] font-[480]">
                            {currentEmpleado.documento}
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--text-muted)] block">
                            {isEs ? 'Cargo / Área' : 'Role / Position'}
                          </span>
                          <span className="text-[var(--text-primary)] font-[480]">
                            {currentEmpleado.cargo || (isEs ? 'Usuario registrado' : 'Registered user')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
                      <p className="text-[13.5px] font-[500] text-[var(--text-primary)]">
                        {isEs ? 'Seguridad de la sesión' : 'Session security'}
                      </p>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {isEs
                          ? 'La sesión se cierra automáticamente tras 30 minutos de inactividad (con aviso a los 28 minutos).'
                          : 'Session expires automatically after 30 minutes of inactivity.'}
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        <OutlineButton
                          type="button"
                          onClick={() => {
                            extendSession();
                            pushToast('exito', isEs ? 'Sesión renovada.' : 'Session extended.');
                          }}
                          className="!min-h-[36px] !py-1.5 !px-3.5 !text-[12.5px]"
                        >
                          {isEs ? 'Extender sesión' : 'Extend session'}
                        </OutlineButton>
                        <OutlineButton
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            navigate('/cuenta/contrasena');
                          }}
                          className="!min-h-[36px] !py-1.5 !px-3.5 !text-[12.5px]"
                        >
                          <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isEs ? 'Cambiar contraseña' : 'Change password'}</span>
                        </OutlineButton>
                        <OutlineButton
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            logout();
                          }}
                          className="!min-h-[36px] !py-1.5 !px-3.5 !text-[12.5px] !text-[var(--status-danger-text)]"
                        >
                          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isEs ? 'Cerrar sesión' : 'Sign out'}</span>
                        </OutlineButton>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 space-y-3">
                    <p className="text-[14px] font-[500] text-[var(--text-primary)]">
                      {isEs ? 'Sesión no iniciada' : 'Not signed in'}
                    </p>
                    <p className="text-[12.5px] text-[var(--text-secondary)]">
                      {isEs
                        ? 'Inicia sesión con tu cuenta para consultar tu perfil, cambiar tu contraseña o gestionar solicitudes.'
                        : 'Sign in to view your profile, change your password or manage requests.'}
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      <PrimaryButton
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate('/login');
                        }}
                        className="!min-h-[36px] !py-1.5 !px-4 !text-[12.5px]"
                      >
                        {isEs ? 'Ir a Iniciar sesión' : 'Go to Sign in'}
                      </PrimaryButton>
                      <OutlineButton
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate('/recuperar-contrasena');
                        }}
                        className="!min-h-[36px] !py-1.5 !px-3.5 !text-[12.5px]"
                      >
                        {isEs ? 'Recuperar contraseña' : 'Recover password'}
                      </OutlineButton>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* D. NOTIFICACIONES */}
            {activeSection === 'notificaciones' && (
              <div className="space-y-5" data-testid="settings-section-notificaciones">
                <div className="border-b border-[var(--border-subtle)] pb-3">
                  <h3 className="text-[16px] font-[520] text-[var(--text-primary)]">
                    {isEs ? 'Notificaciones en pantalla' : 'In-app notifications'}
                  </h3>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">
                    {isEs
                      ? 'La aplicación utiliza avisos emergentes dentro de la interfaz (sin push ni SMS externos).'
                      : 'The application uses in-app toast banners (no external push or SMS channels).'}
                  </p>
                </div>

                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-subtle)]">
                  <div className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-[13.5px] font-[500] text-[var(--text-primary)]">
                        {isEs ? 'Confirmaciones de acciones exitosas' : 'Success confirmations'}
                      </p>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {isEs
                          ? 'Muestra avisos al guardar cambios, asignar técnicos o crear solicitudes.'
                          : 'Show banners when saving changes or creating requests.'}
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={uiPreferences.showSuccessToasts}
                      ariaLabel={isEs ? 'Avisos de éxito' : 'Success toasts'}
                      onChange={(next) => updateUiPreferences({ showSuccessToasts: next })}
                    />
                  </div>

                  <div className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-[13.5px] font-[500] text-[var(--text-primary)]">
                        {isEs ? 'Avisos informativos del sistema' : 'System info notices'}
                      </p>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {isEs
                          ? 'Notificaciones generales de estado y recordatorios operativos.'
                          : 'General status notices and operational reminders.'}
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={uiPreferences.showInfoToasts}
                      ariaLabel={isEs ? 'Avisos informativos' : 'Info toasts'}
                      onChange={(next) => updateUiPreferences({ showInfoToasts: next })}
                    />
                  </div>

                  <div className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-[13.5px] font-[500] text-[var(--text-primary)]">
                        {isEs ? 'Alertas de error y expiración de sesión' : 'Critical error & session alerts'}
                      </p>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {isEs
                          ? 'Siempre activas por seguridad operativa.'
                          : 'Always enabled for operational security.'}
                      </p>
                    </div>
                    <ToggleSwitch
                      checked
                      disabled
                      ariaLabel={isEs ? 'Alertas críticas obligatorias' : 'Required critical alerts'}
                      onChange={() => {}}
                    />
                  </div>
                </div>

                <OutlineButton
                  type="button"
                  onClick={() =>
                    pushToast(
                      'aviso',
                      isEs ? 'Ejemplo de aviso en pantalla.' : 'Sample in-app notification.'
                    )
                  }
                  className="!min-h-[36px] !py-1.5 !px-3.5 !text-[12.5px]"
                >
                  <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEs ? 'Probar aviso en pantalla' : 'Test notification'}</span>
                </OutlineButton>
              </div>
            )}

            {/* E. PRIVACIDAD Y SEGURIDAD */}
            {activeSection === 'privacidad' && (
              <div className="space-y-5" data-testid="settings-section-privacidad">
                <div className="border-b border-[var(--border-subtle)] pb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[16px] font-[520] text-[var(--text-primary)]">
                      {isEs ? 'Privacidad, cookies y seguridad' : 'Privacy, cookies & security'}
                    </h3>
                    <p className="text-[12.5px] text-[var(--text-secondary)]">
                      {isEs
                        ? 'Control de consentimiento (Ley 1581 / RGPD) y medidas de protección activas.'
                        : 'Consent control and active security protections.'}
                    </p>
                  </div>
                  {cookiesDirty && (
                    <span className="px-2.5 py-1 rounded-[40px] bg-[var(--status-warning-soft)] border border-[var(--status-warning-border)] text-[var(--status-warning-text)] text-[11.5px] font-[480]">
                      {isEs ? 'Cambios sin guardar' : 'Unsaved changes'}
                    </span>
                  )}
                </div>

                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-[13.5px] font-[500] text-[var(--text-primary)]">
                    <Cookie className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                    <span>{isEs ? 'Preferencias de cookies' : 'Cookie preferences'}</span>
                  </div>

                  <div className="space-y-2">
                    <label className="flex items-center justify-between gap-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[12.5px]">
                      <span className="text-[var(--text-primary)] font-[480]">
                        {isEs ? 'Esenciales (obligatorias)' : 'Essential (required)'}
                      </span>
                      <input
                        type="checkbox"
                        checked
                        disabled
                        aria-label={isEs ? 'Cookies esenciales obligatorias' : 'Essential cookies required'}
                        className="h-4 w-4 accent-[var(--brand-primary)]"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[12.5px] cursor-pointer">
                      <span className="text-[var(--text-primary)] font-[480]">
                        {isEs ? 'Analíticas' : 'Analytics'}
                      </span>
                      <input
                        type="checkbox"
                        data-testid="settings-cookie-analytics"
                        checked={analyticsEnabled}
                        onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                        className="h-4 w-4 accent-[var(--brand-primary)] cursor-pointer"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[12.5px] cursor-pointer">
                      <span className="text-[var(--text-primary)] font-[480]">
                        {isEs ? 'Funcionales' : 'Functional'}
                      </span>
                      <input
                        type="checkbox"
                        data-testid="settings-cookie-functional"
                        checked={functionalEnabled}
                        onChange={(e) => setFunctionalEnabled(e.target.checked)}
                        className="h-4 w-4 accent-[var(--brand-primary)] cursor-pointer"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[12.5px] cursor-pointer">
                      <span className="text-[var(--text-primary)] font-[480]">Marketing</span>
                      <input
                        type="checkbox"
                        data-testid="settings-cookie-marketing"
                        checked={marketingEnabled}
                        onChange={(e) => setMarketingEnabled(e.target.checked)}
                        className="h-4 w-4 accent-[var(--brand-primary)] cursor-pointer"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <PrimaryButton
                      type="button"
                      data-testid="settings-save-cookies-btn"
                      onClick={handleSaveCookies}
                      className="!min-h-[36px] !py-1.5 !px-4 !text-[12.5px]"
                    >
                      {isEs ? 'Guardar preferencias' : 'Save preferences'}
                    </PrimaryButton>

                    {cookiesSavedNotice && (
                      <span
                        role="status"
                        className="inline-flex items-center gap-1 text-[12px] text-[var(--status-success-text)] font-[480]"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isEs ? 'Preferencias guardadas' : 'Preferences saved'}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Medidas de seguridad reales + Documentos legales */}
                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
                  <p className="text-[13.5px] font-[500] text-[var(--text-primary)]">
                    {isEs ? 'Controles activos y documentación legal' : 'Active controls & legal docs'}
                  </p>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    {isEs
                      ? 'Protección XSS y honeypot en formularios, contraseñas PBKDF2-HMAC-SHA256 y cabeceras HTTP (CSP, HSTS, X-Frame-Options).'
                      : 'XSS & honeypot form protection, PBKDF2-HMAC-SHA256 passwords and HTTP security headers.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <OutlineButton
                      type="button"
                      onClick={() => openLegalDocumentModal('privacidad')}
                      className="!min-h-[32px] !py-1 !px-3 !text-[12px]"
                    >
                      {isEs ? 'Política de Privacidad' : 'Privacy Policy'}
                    </OutlineButton>
                    <OutlineButton
                      type="button"
                      onClick={() => openLegalDocumentModal('cookies')}
                      className="!min-h-[32px] !py-1 !px-3 !text-[12px]"
                    >
                      {isEs ? 'Política de Cookies' : 'Cookie Policy'}
                    </OutlineButton>
                    <OutlineButton
                      type="button"
                      onClick={() => openLegalDocumentModal('aviso-legal')}
                      className="!min-h-[32px] !py-1 !px-3 !text-[12px]"
                    >
                      {isEs ? 'Aviso Legal' : 'Legal Notice'}
                    </OutlineButton>
                  </div>
                </div>
              </div>
            )}

            {/* F. DATOS Y ALMACENAMIENTO */}
            {activeSection === 'datos' && (
              <div className="space-y-5" data-testid="settings-section-datos">
                <div className="border-b border-[var(--border-subtle)] pb-3">
                  <h3 className="text-[16px] font-[520] text-[var(--text-primary)]">
                    {isEs ? 'Datos y almacenamiento local' : 'Data & local storage'}
                  </h3>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">
                    {isEs
                      ? 'Uso real del navegador, exportación de configuración y restablecimiento seguro.'
                      : 'Real browser storage usage, settings export and safe reset.'}
                  </p>
                </div>

                {/* Resumen de registros y desglose real */}
                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[13.5px] font-[500] text-[var(--text-primary)]">
                      {isEs ? 'Espacio utilizado en localStorage' : 'localStorage usage'}
                    </span>
                    <span className="text-[13px] font-mono text-[var(--brand-primary-text)]">
                      {formatBytesCompact(storageReport.totalBytes)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[12px]">
                    <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
                      <span className="text-[var(--text-muted)] block">
                        {isEs ? 'Solicitudes visibles' : 'Visible requests'}
                      </span>
                      <span className="text-[14px] font-[520] text-[var(--text-primary)] tabular-nums">
                        {solicitudes.length}
                      </span>
                    </div>
                    <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
                      <span className="text-[var(--text-muted)] block">
                        {isEs ? 'Recursos en catálogo' : 'Catalog resources'}
                      </span>
                      <span className="text-[14px] font-[520] text-[var(--text-primary)] tabular-nums">
                        {recursos.length}
                      </span>
                    </div>
                  </div>

                  {storageReport.items.length > 0 && (
                    <ul className="divide-y divide-[var(--border-subtle)] text-[12px] border-t border-[var(--border-subtle)] pt-2">
                      {storageReport.items.map((item) => (
                        <li key={item.key} className="py-1.5 flex items-center justify-between gap-2">
                          <span className="text-[var(--text-secondary)] truncate">
                            {isEs ? item.labelEs : item.labelEn}
                          </span>
                          <span className="font-mono text-[var(--text-muted)] shrink-0">
                            {formatBytesCompact(item.bytes)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Exportar y Restablecer */}
                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
                  <div className="flex flex-wrap gap-2.5">
                    <OutlineButton
                      type="button"
                      onClick={handleExportBackup}
                      className="!min-h-[36px] !py-1.5 !px-3.5 !text-[12.5px]"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isEs ? 'Exportar configuración (JSON)' : 'Export settings (JSON)'}</span>
                    </OutlineButton>

                    <OutlineButton
                      type="button"
                      onClick={handleResetVisualPreferences}
                      className="!min-h-[36px] !py-1.5 !px-3.5 !text-[12.5px]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isEs ? 'Restablecer apariencia' : 'Reset appearance'}</span>
                    </OutlineButton>
                  </div>

                  <div className="pt-3 border-t border-[var(--border-subtle)]">
                    {!confirmResetDemo ? (
                      <OutlineButton
                        type="button"
                        onClick={() => setConfirmResetDemo(true)}
                        className="!min-h-[36px] !py-1.5 !px-3.5 !text-[12.5px] !text-[var(--status-danger-text)]"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isEs ? 'Restablecer datos locales demo' : 'Reset local demo data'}</span>
                      </OutlineButton>
                    ) : (
                      <div className="rounded-[10px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-3 space-y-2.5">
                        <p className="text-[12.5px] text-[var(--status-danger-text)] font-[480]">
                          {isEs
                            ? 'Esta acción restaurará el almacenamiento local a los datos semilla iniciales y cerrará la sesión actual.'
                            : 'This will restore local storage to initial seed data and close your active session.'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <PrimaryButton
                            type="button"
                            onClick={handleConfirmResetDemo}
                            className="!min-h-[32px] !py-1 !px-3 !text-[12px] !bg-[var(--status-danger)]"
                          >
                            {isEs ? 'Confirmar restablecimiento' : 'Confirm reset'}
                          </PrimaryButton>
                          <OutlineButton
                            type="button"
                            onClick={() => setConfirmResetDemo(false)}
                            className="!min-h-[32px] !py-1 !px-3 !text-[12px]"
                          >
                            {isEs ? 'Cancelar' : 'Cancel'}
                          </OutlineButton>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* G. ACERCA DE */}
            {activeSection === 'acerca' && (
              <div className="space-y-5" data-testid="settings-section-acerca">
                <div className="border-b border-[var(--border-subtle)] pb-3">
                  <h3 className="text-[16px] font-[520] text-[var(--text-primary)]">
                    {isEs ? 'Información de la aplicación' : 'Application information'}
                  </h3>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">
                    {isEs
                      ? 'Plataforma Corporativa de Solicitudes de Mantenimiento.'
                      : 'Corporate Maintenance Request Platform.'}
                  </p>
                </div>

                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2.5 text-[12.5px]">
                  <div className="flex justify-between gap-4">
                    <span className="text-[var(--text-muted)]">{isEs ? 'Aplicación' : 'Application'}</span>
                    <span className="text-[var(--text-primary)] font-[480]">
                      Plataforma de Solicitudes de Mantenimiento
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-[var(--text-muted)]">{isEs ? 'Arquitectura' : 'Stack'}</span>
                    <span className="text-[var(--text-primary)]">React 19 · TypeScript · Express API</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-[var(--text-muted)]">{isEs ? 'Cumplimiento' : 'Compliance'}</span>
                    <span className="text-[var(--text-primary)]">Ley 1581 de 2012 · RGPD · WCAG 2.2 AA</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-[var(--text-muted)]">{isEs ? 'Sistema de diseño' : 'Design system'}</span>
                    <span className="text-[var(--text-primary)]">Mercury (Blue-Hour)</span>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
