import React from 'react';
import { Globe, Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SettingsButton } from './SettingsModal';

export function ThemeLanguageControls({ className = '' }: { className?: string }) {
  const { theme, toggleTheme, language, toggleLanguage } = useApp();

  const isDark = theme === 'dark';
  const isEs = language === 'es';

  const themeAriaLabel = isEs
    ? isDark
      ? 'Cambiar a modo claro (actual: modo oscuro)'
      : 'Cambiar a modo oscuro (actual: modo claro)'
    : isDark
    ? 'Switch to light mode (current: dark mode)'
    : 'Switch to dark mode (current: light mode)';

  const langAriaLabel = isEs
    ? 'Cambiar idioma a inglés (actual: Español)'
    : 'Switch language to Spanish (current: English)';

  return (
    <div
      role="group"
      aria-label={isEs ? 'Preferencias de visualización e idioma' : 'Display and language preferences'}
      className={`inline-flex items-center gap-2 shrink-0 ${className}`}
    >
      {/* Theme Toggle (40x40 Pill Control) */}
      <button
        type="button"
        data-testid="theme-toggle-btn"
        onClick={toggleTheme}
        aria-label={themeAriaLabel}
        aria-pressed={!isDark}
        title={themeAriaLabel}
        className="inline-flex items-center justify-center w-[40px] h-[40px] rounded-[40px] border border-[var(--border-subtle)] bg-transparent hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] transition-[background-color,border-color] duration-150 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] focus-visible:outline-offset-2"
      >
        {isDark ? (
          <Sun className="w-[16px] h-[16px] text-[var(--text-secondary)] shrink-0" aria-hidden="true" />
        ) : (
          <Moon className="w-[16px] h-[16px] text-[var(--text-secondary)] shrink-0" aria-hidden="true" />
        )}
      </button>

      {/* Language Toggle ES / EN (Pill Control) */}
      <button
        type="button"
        data-testid="lang-toggle-btn"
        onClick={toggleLanguage}
        aria-label={langAriaLabel}
        aria-pressed={!isEs}
        title={langAriaLabel}
        className="inline-flex items-center gap-1.5 px-3.5 h-[40px] rounded-[40px] border border-[var(--border-subtle)] bg-transparent hover:bg-[var(--bg-subtle)] text-[12px] font-[480] uppercase tracking-[0.04em] text-[var(--text-primary)] transition-[background-color,border-color] duration-150 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] focus-visible:outline-offset-2"
      >
        <Globe className="w-[14px] h-[14px] text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        <span className="inline-flex items-center gap-1">
          <span className={isEs ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] font-[400]'}>
            ES
          </span>
          <span aria-hidden="true" className="text-[var(--border-default)]">
            /
          </span>
          <span className={!isEs ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] font-[400]'}>
            EN
          </span>
        </span>
      </button>

      {/* Settings Button (Gear Icon -> Unified Preferences Modal) */}
      <SettingsButton />
    </div>
  );
}
