import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, LogOut, Menu, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from 'motion/react';
import { useApp } from '../context/AppContext';
import { LogoLockup } from './ConstellationCanvas';
import { GhostButton, ModalDialog, OutlineButton, PrimaryButton } from './CommonUI';
import { CookiePreferencesLink } from './CookieConsentBanner';
import { LegalFooterLinks } from './LegalDocumentsModal';
import { ThemeLanguageControls } from './ThemeLanguageControls';
import {
  calcularDistribucionHeader,
  ETIQUETA_PERFIL,
  HeaderLayoutAllocation,
  HeaderLayoutInput,
  NavLinkItem,
} from '../services/domainRules';

export { calcularDistribucionHeader, type HeaderLayoutAllocation, type HeaderLayoutInput, type NavLinkItem };

export function ToastFeedbackBanner() {
  const { toasts, dismissToast } = useApp();
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-live="polite"
      data-testid="toast-feedback-banner"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2.5 max-w-[460px] w-[calc(100%-32px)] pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const isError = toast.tipo === 'error';
          const isWarn = toast.tipo === 'aviso';
          const accentStyle = isError
            ? 'border-[var(--status-danger-border)] text-[var(--status-danger-text)]'
            : isWarn
            ? 'border-[var(--status-warning-border)] text-[var(--status-warning-text)]'
            : 'border-[var(--border-default)] text-[var(--status-success-text)]';
          const Icon = isError ? AlertCircle : isWarn ? AlertTriangle : CheckCircle2;

          return (
            <motion.div
              key={toast.id}
              layout
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className={`pointer-events-auto w-full surface-elevated border px-5 py-3.5 flex items-center justify-between gap-3 ${accentStyle}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span className="text-[14px] font-[420] text-[var(--text-primary)] leading-[1.4]">
                  {toast.texto}
                </span>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Cerrar notificación"
                title="Cerrar"
                className="text-[var(--text-secondary)] bg-[var(--bg-subtle)] border border-[var(--border-default)] hover:text-[var(--status-danger-text)] hover:bg-[var(--status-danger-soft)] hover:border-[var(--status-danger)]/40 p-1.5 rounded-full transition-[background-color,color,border-color] duration-150 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const {
    pathname,
    navigate,
    currentUser,
    currentEmpleado,
    isAdmin,
    isTecnico,
    logout,
    sessionExpiringSoon,
    extendSession,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothScrollProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });
  const headerRef = useRef<HTMLElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(1200, window.innerWidth) : 1200
  );

  useEffect(() => {
    const updateWidth = () => {
      if (headerRef.current) {
        setContainerWidth(headerRef.current.clientWidth);
      } else if (typeof window !== 'undefined') {
        setContainerWidth(Math.min(1200, window.innerWidth));
      }
    };

    updateWidth();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && headerRef.current) {
      observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          setContainerWidth(entry.contentRect.width);
        }
      });
      observer.observe(headerRef.current);
    }

    window.addEventListener('resize', updateWidth);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, []);

  const navLinks: NavLinkItem[] = useMemo(
    () =>
      isAdmin
        ? [
            { id: 'inicio', label: 'Inicio', path: '/', priority: 1, estimatedWidthPx: 48 },
            {
              id: 'solicitudes',
              label: 'Solicitudes',
              path: '/solicitudes',
              priority: 1,
              estimatedWidthPx: 88,
              matchPrefix: true,
            },
            {
              id: 'usuarios',
              label: 'Usuarios',
              path: '/admin/usuarios',
              priority: 2,
              estimatedWidthPx: 70,
            },
            {
              id: 'empleados',
              label: 'Empleados',
              path: '/admin/empleados',
              priority: 2,
              estimatedWidthPx: 84,
              matchPrefix: true,
            },
            {
              id: 'recursos',
              label: 'Recursos',
              path: '/admin/recursos',
              priority: 3,
              estimatedWidthPx: 74,
              matchPrefix: true,
            },
            {
              id: 'categorias',
              label: 'Categorías',
              path: '/admin/categorias',
              priority: 3,
              estimatedWidthPx: 86,
            },
          ]
        : isTecnico
        ? [
            { id: 'inicio', label: 'Inicio', path: '/', priority: 1, estimatedWidthPx: 48 },
            {
              id: 'asignaciones',
              label: 'Mis Asignaciones',
              path: '/tecnico/solicitudes',
              priority: 1,
              estimatedWidthPx: 132,
              matchPrefix: true,
            },
          ]
        : [
            { id: 'inicio', label: 'Inicio', path: '/', priority: 1, estimatedWidthPx: 48 },
            {
              id: 'mis-solicitudes',
              label: 'Mis Solicitudes',
              path: '/solicitudes',
              priority: 1,
              estimatedWidthPx: 120,
              matchPrefix: true,
            },
          ],
    [isAdmin, isTecnico]
  );

  const layoutAllocation = useMemo(() => {
    const fullName = currentEmpleado
      ? `${currentEmpleado.nombres} ${currentEmpleado.apellidos}`
      : '';
    return calcularDistribucionHeader({
      containerWidth,
      navItems: navLinks,
      hasPrimaryCta: false,
      userDisplayLength: fullName.length,
    });
  }, [containerWidth, navLinks, currentEmpleado]);

  const isLinkActive = (item: NavLinkItem) => {
    if (item.path === '/') return pathname === '/';
    if (item.path === '/solicitudes' || item.path === '/tecnico/solicitudes') {
      return (
        pathname === '/solicitudes' ||
        pathname === '/tecnico' ||
        pathname === '/tecnico/solicitudes' ||
        (pathname.startsWith('/solicitudes/') && pathname !== '/solicitudes/nueva')
      );
    }
    return item.matchPrefix ? pathname.startsWith(item.path) : pathname === item.path;
  };

  const handleNavClick = (path: string) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>

      {/* Sticky Mercury Top Navigation Bar — Single-Line Pill Navigation */}
      {currentUser && currentEmpleado && !currentUser.debeCambiarPassword && (
        <header
          ref={headerRef}
          data-layout-mode={layoutAllocation.mode}
          className="sticky top-0 z-30 w-full bg-[var(--bg-header)] backdrop-blur-md border-b border-[var(--border-subtle)]"
        >
          <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-2.5 lg:gap-4 flex-nowrap">
            {/* Zone 1: Brand lockup */}
            <LogoLockup onClick={() => handleNavClick('/')} />

            {/* Zone 2: Single-line navigation pill links (scrolls internally if needed without clipping Zone 3) */}
            <nav
              aria-label="Navegación principal"
              className="hidden md:flex items-center justify-center flex-nowrap min-w-0 flex-1 overflow-x-auto no-scrollbar"
              style={{ gap: `${Math.max(2, layoutAllocation.navGapPx - 8)}px` }}
            >
              {navLinks.map((item) => {
                const active = isLinkActive(item);
                return (
                  <button
                    key={item.path}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => handleNavClick(item.path)}
                    className={`relative h-[36px] px-2.5 lg:px-3 rounded-[40px] text-[13px] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] focus-visible:outline-offset-2 ${
                      active
                        ? 'text-[var(--text-primary)] font-[480]'
                        : 'text-[var(--text-secondary)] font-[400] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]/60'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="app-nav-active-pill"
                        aria-hidden="true"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0.01 }
                            : { type: 'spring', stiffness: 420, damping: 34 }
                        }
                        className="absolute inset-0 rounded-[40px] bg-[var(--bg-subtle)] -z-10"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Theme & Language Controls + User session (always pinned & visible) */}
            <div className="flex items-center gap-2 lg:gap-2.5 shrink-0 flex-nowrap">
              <ThemeLanguageControls />

              <div className="hidden md:flex items-center gap-2 pl-2.5 border-l border-[var(--border-subtle)] text-[13px] whitespace-nowrap shrink-0">
                <div className="hidden xl:flex items-center gap-2">
                  <span className="text-[var(--text-primary)] font-[420] whitespace-nowrap max-w-[180px] truncate">
                    {currentEmpleado.nombres} {currentEmpleado.apellidos}
                  </span>
                </div>
                <OutlineButton
                  type="button"
                  data-testid="btn-cerrar-sesion"
                  onClick={() => logout()}
                  className="!text-[13px] !min-h-[36px] !py-1.5 !px-3.5 !border-[var(--border-default)] hover:!bg-[var(--bg-subtle)]"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Cerrar sesión</span>
                </OutlineButton>
              </div>

              <button
                type="button"
                aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="md:hidden w-[40px] h-[40px] rounded-[40px] border border-[var(--border-subtle)] bg-transparent hover:bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                {mobileMenuOpen ? (
                  <X className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Menu className="w-5 h-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Drawer (< 768px) */}
          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="md:hidden overflow-hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              >
                <div className="px-4 py-5 space-y-4">
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                    <div className="min-w-0">
                      <p className="text-[14px] font-[480] text-[var(--text-primary)] truncate">
                        {currentEmpleado.nombres} {currentEmpleado.apellidos}
                      </p>
                      <span className="mt-1 inline-block px-2.5 py-0.5 rounded-[40px] bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-[11px] font-[480]">
                        {ETIQUETA_PERFIL[currentUser.perfil]}
                      </span>
                    </div>
                    <OutlineButton onClick={() => logout()} className="!min-h-[40px] !py-1.5 !px-4 !text-[13px]">
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cerrar sesión</span>
                    </OutlineButton>
                  </div>
                  <nav aria-label="Navegación móvil" className="flex flex-col gap-1">
                    {navLinks.map((item) => {
                      const active = isLinkActive(item);
                      return (
                        <button
                          key={item.path}
                          type="button"
                          aria-current={active ? 'page' : undefined}
                          onClick={() => handleNavClick(item.path)}
                          className={`w-full text-left px-4 py-2.5 min-h-[44px] rounded-[40px] text-[14px] cursor-pointer transition-colors ${
                            active
                              ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-[480]'
                              : 'text-[var(--text-secondary)] font-[400] hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </nav>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Mercury hairline scroll progress indicator across all authenticated sessions */}
          <motion.div
            aria-hidden="true"
            style={{ scaleX: smoothScrollProgress, transformOrigin: '0% 50%' }}
            className="h-[2px] w-full bg-[var(--brand-primary)] opacity-85"
          />
        </header>
      )}

      {/* Toast Feedback Banner */}
      <ToastFeedbackBanner />

      {/* Main Viewport (1200px Mercury Container) with smooth route transitions */}
      <main
        id="main-content"
        className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={pathname}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Quiet Mercury Disclaimer Footer */}
      {currentUser && !currentUser.debeCambiarPassword && (
        <footer className="w-full border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-6">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[12px] font-[480] tracking-[0.01em] text-[var(--text-muted)]">
            <span className="text-[var(--text-secondary)]">
              OrbitaOps · Plataforma de Solicitudes de Mantenimiento
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <LegalFooterLinks />
              <CookiePreferencesLink />
              <span className="tabular-nums">
                Perfil activo:{' '}
                <span className="text-[var(--text-primary)]">{ETIQUETA_PERFIL[currentUser.perfil]}</span>
              </span>
            </div>
          </div>
        </footer>
      )}

      {/* Session expiry warning at 28 minutes (User Flow RC-02 / 4.7) */}
      <ModalDialog
        open={sessionExpiringSoon}
        title="Su sesión va a expirar"
        onClose={extendSession}
      >
        <p className="body-readable text-[var(--text-secondary)] mb-7">
          Por inactividad, la sesión se cerrará automáticamente al cumplir 30 minutos. ¿Desea continuar conectado?
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <PrimaryButton onClick={extendSession}>Seguir conectado</PrimaryButton>
          <OutlineButton onClick={() => logout()}>Cerrar sesión</OutlineButton>
        </div>
      </ModalDialog>
    </div>
  );
}
