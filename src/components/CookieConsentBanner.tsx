import React, { useEffect, useState } from 'react';
import { Cookie, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { GhostButton, ModalDialog, OutlineButton, PrimaryButton } from './CommonUI';
import { openLegalDocumentModal } from './LegalDocumentsModal';
import {
  buildCookiePreferences,
  CookiePreferences,
  getSavedCookiePreferences,
  OPEN_COOKIE_PREFERENCES_EVENT,
  openCookiePreferencesModal,
  saveCookiePreferences,
  syncThirdPartyScripts,
} from '../services/cookieConsent';

export function CookiePreferencesLink({ className = '' }: { className?: string }) {
  return (
    <button
      type="button"
      data-testid="footer-cookie-preferences-link"
      onClick={() => openCookiePreferencesModal()}
      className={`inline-flex items-center gap-1.5 text-[12px] font-[480] text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4 cursor-pointer transition-colors ${className}`}
    >
      <Cookie className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Cambiar o revocar cookies</span>
    </button>
  );
}

export function CookieConsentBanner() {
  const [savedPrefs, setSavedPrefs] = useState<CookiePreferences | null>(() =>
    getSavedCookiePreferences()
  );
  const [bannerVisible, setBannerVisible] = useState<boolean>(() => !getSavedCookiePreferences());
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  const [analyticsEnabled, setAnalyticsEnabled] = useState<boolean>(
    () => savedPrefs?.analytics ?? false
  );
  const [functionalEnabled, setFunctionalEnabled] = useState<boolean>(
    () => savedPrefs?.functional ?? false
  );
  const [marketingEnabled, setMarketingEnabled] = useState<boolean>(
    () => savedPrefs?.marketing ?? false
  );

  // Al montar: sincronizar bloqueo previo o scripts ya autorizados
  useEffect(() => {
    const current = getSavedCookiePreferences();
    setSavedPrefs(current);
    setBannerVisible(!current);
    syncThirdPartyScripts(current);
  }, []);

  // Permitir reabrir configuración o revocar consentimiento desde cualquier pie de página
  useEffect(() => {
    const handleOpenPreferences = () => {
      const current = getSavedCookiePreferences();
      setAnalyticsEnabled(current?.analytics ?? false);
      setFunctionalEnabled(current?.functional ?? false);
      setMarketingEnabled(current?.marketing ?? false);
      setPreferencesOpen(true);
    };

    window.addEventListener(OPEN_COOKIE_PREFERENCES_EVENT, handleOpenPreferences);
    return () => {
      window.removeEventListener(OPEN_COOKIE_PREFERENCES_EVENT, handleOpenPreferences);
    };
  }, []);

  const persistAndClose = (prefs: CookiePreferences) => {
    saveCookiePreferences(prefs);
    setSavedPrefs(prefs);
    setAnalyticsEnabled(prefs.analytics);
    setFunctionalEnabled(prefs.functional);
    setMarketingEnabled(prefs.marketing);
    setBannerVisible(false);
    setPreferencesOpen(false);
  };

  const handleAcceptAll = () => {
    persistAndClose(
      buildCookiePreferences({
        analytics: true,
        functional: true,
        marketing: true,
      })
    );
  };

  const handleRejectNonEssential = () => {
    persistAndClose(
      buildCookiePreferences({
        analytics: false,
        functional: false,
        marketing: false,
      })
    );
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    persistAndClose(
      buildCookiePreferences({
        analytics: analyticsEnabled,
        functional: functionalEnabled,
        marketing: marketingEnabled,
      })
    );
  };

  const handleOpenConfigFromBanner = () => {
    setAnalyticsEnabled(savedPrefs?.analytics ?? false);
    setFunctionalEnabled(savedPrefs?.functional ?? false);
    setMarketingEnabled(savedPrefs?.marketing ?? false);
    setPreferencesOpen(true);
  };

  return (
    <>
      {bannerVisible && !preferencesOpen && (
        <aside
          role="region"
          aria-label="Aviso de consentimiento de cookies y privacidad"
          data-testid="cookie-consent-banner"
          className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-6 sm:bottom-6 z-40 sm:max-w-[540px] surface-elevated p-5 sm:p-6 animate-ds-enter"
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="w-9 h-9 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-primary)] shrink-0 mt-0.5"
              >
                <ShieldCheck className="w-4 h-4" />
              </span>
              <div className="space-y-1.5 min-w-0">
                <h2 className="text-[16px] font-[480] text-[var(--text-primary)] leading-[1.3]">
                  Privacidad y consentimiento de cookies
                </h2>
                <p className="text-[13px] leading-[1.5] text-[var(--text-secondary)]">
                  Utilizamos cookies técnicas esenciales para autenticación y preferencias de idioma/tema. Los scripts de terceros (analítica, mapas o marketing) permanecen{' '}
                  <strong className="font-[480] text-[var(--text-primary)]">bloqueados por defecto</strong>{' '}
                  conforme al RGPD y la Ley 1581 de 2012 hasta que usted otorgue su autorización expresa. Puede cambiar o revocar su decisión en cualquier momento desde el pie de página o consultar nuestra{' '}
                  <button
                    type="button"
                    onClick={() => openLegalDocumentModal('privacidad')}
                    className="underline underline-offset-2 text-[var(--text-primary)] hover:text-[var(--brand-primary-text)] cursor-pointer"
                  >
                    Política de Privacidad
                  </button>{' '}
                  y{' '}
                  <button
                    type="button"
                    onClick={() => openLegalDocumentModal('cookies')}
                    className="underline underline-offset-2 text-[var(--text-primary)] hover:text-[var(--brand-primary-text)] cursor-pointer"
                  >
                    Política de Cookies
                  </button>
                  .
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <PrimaryButton
                type="button"
                data-testid="cookie-btn-accept-all"
                onClick={handleAcceptAll}
                className="!min-h-[40px] !py-2 !px-4 !text-[13px]"
              >
                Aceptar todas
              </PrimaryButton>
              <OutlineButton
                type="button"
                data-testid="cookie-btn-reject-non-essential"
                onClick={handleRejectNonEssential}
                className="!min-h-[40px] !py-2 !px-4 !text-[13px]"
              >
                Rechazar no esenciales
              </OutlineButton>
              <GhostButton
                type="button"
                data-testid="cookie-btn-configure"
                onClick={handleOpenConfigFromBanner}
                className="!min-h-[40px] !py-2 !px-3.5 !text-[13px]"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Configurar preferencias</span>
              </GhostButton>
            </div>
          </div>
        </aside>
      )}

      <ModalDialog
        open={preferencesOpen}
        title="Configurar preferencias de cookies"
        onClose={() => setPreferencesOpen(false)}
        maxWidth="max-w-[560px]"
      >
        <form onSubmit={handleSaveCustom} className="space-y-5">
          <p className="text-[14px] leading-[1.5] text-[var(--text-secondary)]">
            Administre su consentimiento conforme al RGPD y la Ley 1581 de Protección de Datos. Ningún script externo se carga sin su permiso explícito.
          </p>

          <div className="space-y-3">
            {/* Categoría 1: Estrictamente necesarias */}
            <div className="rounded-[12px] bg-[var(--bg-canvas)] p-4 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-[14px] font-[480] text-[var(--text-primary)]">
                  Cookies técnicas y esenciales
                </p>
                <p className="text-[12px] leading-[1.45] text-[var(--text-muted)]">
                  Necesarias para el inicio de sesión, seguridad RBAC, idioma, tema y almacenamiento de esta preferencia. Siempre activas.
                </p>
              </div>
              <span className="px-3 py-1 rounded-[40px] bg-[var(--bg-subtle)] text-[11px] font-[480] text-[var(--text-primary)] shrink-0">
                Siempre activas
              </span>
            </div>

            {/* Categoría 2: Analítica */}
            <label className="rounded-[12px] bg-[var(--bg-canvas)] p-4 flex items-start justify-between gap-4 cursor-pointer hover:bg-[var(--bg-subtle)]/50 transition-colors">
              <div className="space-y-1">
                <p className="text-[14px] font-[480] text-[var(--text-primary)]">
                  Analítica y medición (ej. Google Analytics)
                </p>
                <p className="text-[12px] leading-[1.45] text-[var(--text-muted)]">
                  Permite medir el rendimiento y uso de la plataforma de forma agregada. Bloqueada hasta su aceptación.
                </p>
              </div>
              <input
                type="checkbox"
                data-testid="cookie-toggle-analytics"
                checked={analyticsEnabled}
                onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                className="mt-1 w-4 h-4 accent-[var(--brand-primary)] shrink-0 cursor-pointer"
              />
            </label>

            {/* Categoría 3: Funcionales / Mapas */}
            <label className="rounded-[12px] bg-[var(--bg-canvas)] p-4 flex items-start justify-between gap-4 cursor-pointer hover:bg-[var(--bg-subtle)]/50 transition-colors">
              <div className="space-y-1">
                <p className="text-[14px] font-[480] text-[var(--text-primary)]">
                  Servicios funcionales externos (ej. Mapas)
                </p>
                <p className="text-[12px] leading-[1.45] text-[var(--text-muted)]">
                  Habilita incrustaciones externas de geolocalización o mapas de terceros. Bloqueada hasta su aceptación.
                </p>
              </div>
              <input
                type="checkbox"
                data-testid="cookie-toggle-functional"
                checked={functionalEnabled}
                onChange={(e) => setFunctionalEnabled(e.target.checked)}
                className="mt-1 w-4 h-4 accent-[var(--brand-primary)] shrink-0 cursor-pointer"
              />
            </label>

            {/* Categoría 4: Marketing */}
            <label className="rounded-[12px] bg-[var(--bg-canvas)] p-4 flex items-start justify-between gap-4 cursor-pointer hover:bg-[var(--bg-subtle)]/50 transition-colors">
              <div className="space-y-1">
                <p className="text-[14px] font-[480] text-[var(--text-primary)]">
                  Marketing y seguimiento (ej. Meta Pixel)
                </p>
                <p className="text-[12px] leading-[1.45] text-[var(--text-muted)]">
                  Utilizada para atribución y campañas externas. Permanece desactivada por defecto.
                </p>
              </div>
              <input
                type="checkbox"
                data-testid="cookie-toggle-marketing"
                checked={marketingEnabled}
                onChange={(e) => setMarketingEnabled(e.target.checked)}
                className="mt-1 w-4 h-4 accent-[var(--brand-primary)] shrink-0 cursor-pointer"
              />
            </label>
          </div>

          {savedPrefs && (
            <p className="text-[12px] font-mono-code text-[var(--text-muted)]">
              Última elección registrada: {new Date(savedPrefs.updatedAt).toLocaleString()}
            </p>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            <PrimaryButton type="submit" data-testid="cookie-btn-save-preferences">
              Guardar preferencias
            </PrimaryButton>
            <OutlineButton type="button" onClick={handleAcceptAll}>
              Aceptar todas
            </OutlineButton>
            <GhostButton type="button" onClick={handleRejectNonEssential}>
              Rechazar no esenciales
            </GhostButton>
          </div>
        </form>
      </ModalDialog>
    </>
  );
}
