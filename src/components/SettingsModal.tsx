import React, { useEffect, useState } from 'react';
import { Check, Cookie, Globe, Moon, Settings, Sun, Type } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ModalDialog, OutlineButton, PrimaryButton } from './CommonUI';
import {
  buildCookiePreferences,
  COOKIE_CONSENT_UPDATED_EVENT,
  CookiePreferences,
  getSavedCookiePreferences,
  saveCookiePreferences,
  syncThirdPartyScripts,
} from '../services/cookieConsent';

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
      aria-label={isEs ? 'Abrir panel de ajustes' : 'Open settings panel'}
      title={label}
      className={`inline-flex items-center gap-1.5 px-3 h-[40px] rounded-[40px] border border-[var(--border-subtle)] bg-transparent hover:bg-[var(--bg-subtle)] text-[12px] font-[480] text-[var(--text-primary)] transition-[background-color,border-color] duration-150 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] focus-visible:outline-offset-2 shrink-0 ${className}`}
    >
      <Settings className="w-[15px] h-[15px] text-[var(--text-secondary)] shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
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
    increaseFontSize,
    decreaseFontSize,
    resetFontSize,
  } = useApp();

  const [open, setOpen] = useState(false);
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

  const isEs = language === 'es';
  const isDark = theme === 'dark';

  useEffect(() => {
    const handleOpen = () => {
      const current = getSavedCookiePreferences();
      setAnalyticsEnabled(current?.analytics ?? false);
      setFunctionalEnabled(current?.functional ?? false);
      setMarketingEnabled(current?.marketing ?? false);
      setCookiesSavedNotice(false);
      setOpen(true);
    };

    const handleConsentUpdated = (event: Event) => {
      const prefs = (event as CustomEvent<CookiePreferences>).detail;
      if (!prefs) return;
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

  const handleSaveCookies = () => {
    const prefs = buildCookiePreferences({
      analytics: analyticsEnabled,
      functional: functionalEnabled,
      marketing: marketingEnabled,
    });
    saveCookiePreferences(prefs);
    syncThirdPartyScripts(prefs);
    setCookiesSavedNotice(true);
    window.setTimeout(() => setCookiesSavedNotice(false), 2500);
  };

  const fontScalePct = Math.round((fontSize / 16) * 100);

  return (
    <ModalDialog
      open={open}
      title={isEs ? 'Ajustes y preferencias' : 'Settings & preferences'}
      onClose={() => setOpen(false)}
      maxWidth="max-w-[580px]"
    >
      <div className="space-y-5" data-testid="settings-modal-content">
        {/* 1. Apariencia (Modo Oscuro / Claro) */}
        <section className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="w-8 h-8 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-primary)] shrink-0 mt-0.5"
              >
                {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </span>
              <div>
                <h3 className="text-[14px] font-[500] text-[var(--text-primary)]">
                  {isEs ? 'Apariencia' : 'Appearance'}
                </h3>
                <p className="text-[12.5px] text-[var(--text-secondary)]">
                  {isEs
                    ? isDark
                      ? 'Modo oscuro activo (predeterminado según sistema o elección)'
                      : 'Modo claro activo'
                    : isDark
                    ? 'Dark mode active'
                    : 'Light mode active'}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={isDark}
              data-testid="settings-theme-switch"
              aria-label={isEs ? 'Alternar modo oscuro o claro' : 'Toggle dark or light mode'}
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                isDark
                  ? 'bg-[var(--brand-primary)] border-[var(--brand-primary)]'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-default)]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  isDark ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </section>

        {/* 2. Selector de Idioma */}
        <section className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="w-8 h-8 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-primary)] shrink-0 mt-0.5"
              >
                <Globe className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-[14px] font-[500] text-[var(--text-primary)]">
                  {isEs ? 'Idioma de la interfaz' : 'Interface language'}
                </h3>
                <p className="text-[12.5px] text-[var(--text-secondary)]">
                  {isEs ? 'Elige Español o Inglés' : 'Choose Spanish or English'}
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label={isEs ? 'Selector de idioma' : 'Language selector'}
              className="inline-flex rounded-[10px] border border-[var(--border-subtle)] p-1 bg-[var(--bg-surface)] shrink-0"
            >
              <button
                type="button"
                data-testid="settings-lang-es"
                aria-pressed={isEs}
                onClick={() => setLanguage('es')}
                className={`px-3 py-1.5 rounded-[8px] text-[12.5px] font-[480] cursor-pointer transition-colors ${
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
                className={`px-3 py-1.5 rounded-[8px] text-[12.5px] font-[480] cursor-pointer transition-colors ${
                  !isEs
                    ? 'bg-[var(--brand-primary)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                English
              </button>
            </div>
          </div>
        </section>

        {/* 3. Accesibilidad básica: Tamaño de letra */}
        <section className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="w-8 h-8 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-primary)] shrink-0 mt-0.5"
              >
                <Type className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-[14px] font-[500] text-[var(--text-primary)]">
                  {isEs ? 'Accesibilidad · Tamaño de letra' : 'Accessibility · Font size'}
                </h3>
                <p className="text-[12.5px] text-[var(--text-secondary)]">
                  {isEs ? `Escala actual: ${fontScalePct}% (${fontSize}px)` : `Current scale: ${fontScalePct}% (${fontSize}px)`}
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 shrink-0">
              <OutlineButton
                type="button"
                data-testid="settings-font-decrease"
                onClick={decreaseFontSize}
                disabled={fontSize <= 14}
                aria-label={isEs ? 'Disminuir tamaño de letra' : 'Decrease font size'}
                className="!min-h-[34px] !py-1 !px-3 !text-[12.5px]"
              >
                A-
              </OutlineButton>
              <OutlineButton
                type="button"
                data-testid="settings-font-reset"
                onClick={resetFontSize}
                aria-label={isEs ? 'Restablecer tamaño de letra' : 'Reset font size'}
                className="!min-h-[34px] !py-1 !px-3 !text-[12px]"
              >
                100%
              </OutlineButton>
              <OutlineButton
                type="button"
                data-testid="settings-font-increase"
                onClick={increaseFontSize}
                disabled={fontSize >= 20}
                aria-label={isEs ? 'Aumentar tamaño de letra' : 'Increase font size'}
                className="!min-h-[34px] !py-1 !px-3 !text-[12.5px]"
              >
                A+
              </OutlineButton>
            </div>
          </div>
        </section>

        {/* 4. Privacidad y Cookies */}
        <section className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="w-8 h-8 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-primary)] shrink-0 mt-0.5"
            >
              <Cookie className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-[14px] font-[500] text-[var(--text-primary)]">
                {isEs ? 'Privacidad y Cookies' : 'Privacy & Cookies'}
              </h3>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                {isEs
                  ? 'Conectado con el bloqueo previo de scripts de terceros (Ley 1581 / RGPD).'
                  : 'Connected to third-party script blocking.'}
              </p>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[12.5px]">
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

            <label className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[12.5px] cursor-pointer">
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

            <label className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[12.5px] cursor-pointer">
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

            <label className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[12.5px] cursor-pointer">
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
        </section>
      </div>
    </ModalDialog>
  );
}
