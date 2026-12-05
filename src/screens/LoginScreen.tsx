import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  LogIn,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LogoLockup } from '../components/ConstellationCanvas';
import {
  AlertBanner,
  FieldError,
  FieldLabel,
  GhostButton,
  inputBaseClass,
  ModalDialog,
  OutlineButton,
  PrimaryButton,
} from '../components/CommonUI';
import { ThemeLanguageControls } from '../components/ThemeLanguageControls';
import { ServiceScrollNarrative } from '../components/ServiceScrollNarrative';
import { CampoRegistro, validarDatosRegistro } from '../services/domainRules';
import { containsXssOrInjectionPattern, sanitizePlainText } from '../services/inputSanitizer';

const SpaceMaintenanceHero3D = lazy(() => import('../components/SpaceMaintenanceHero3D'));

export function LoginScreen() {
  const {
    pathname,
    navigate,
    login,
    registrarCuenta,
    loginNotice,
    clearLoginNotice,
    resetDemoData,
    theme,
  } = useApp();
  const isLightTheme = theme === 'light';

  const [authModalOpen, setAuthModalOpen] = useState<boolean>(() => pathname === '/registro');
  const [authMode, setAuthMode] = useState<'login' | 'register'>(() =>
    pathname === '/registro' ? 'register' : 'login'
  );

  // Estado de inicio de sesión
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [websiteHoneypot, setWebsiteHoneypot] = useState('');

  // Estado de registro de usuario
  const [regNombres, setRegNombres] = useState('');
  const [regApellidos, setRegApellidos] = useState('');
  const [regDocumento, setRegDocumento] = useState('');
  const [regCorreo, setRegCorreo] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regTouched, setRegTouched] = useState<Partial<Record<CampoRegistro, boolean>>>({});
  const [regFieldErrors, setRegFieldErrors] = useState<Partial<Record<CampoRegistro, string>>>({});
  const [regFormError, setRegFormError] = useState<string | null>(null);
  const [regSubmitting, setRegSubmitting] = useState(false);

  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);
  const regFirstInputRef = useRef<HTMLInputElement | null>(null);
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  // Mercury-style scroll progress hairline & hero scroll recession/parallax
  const { scrollYProgress: pageScrollProgress } = useScroll();
  const smoothPageProgress = useSpring(pageScrollProgress, {
    stiffness: 160,
    damping: 30,
    restDelta: 0.001,
  });

  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });
  const heroCopyY = useTransform(heroScrollProgress, [0, 1], prefersReducedMotion ? [0, 0] : [0, -56]);
  const heroCopyScale = useTransform(heroScrollProgress, [0, 1], prefersReducedMotion ? [1, 1] : [1, 0.96]);
  const heroCopyOpacity = useTransform(heroScrollProgress, [0, 0.82], prefersReducedMotion ? [1, 1] : [1, 0.2]);
  const heroBgY = useTransform(heroScrollProgress, [0, 1], prefersReducedMotion ? [0, 0] : [0, 72]);
  const heroBgScale = useTransform(heroScrollProgress, [0, 1], prefersReducedMotion ? [1.05, 1.05] : [1.05, 1.13]);

  useEffect(() => {
    if (pathname === '/registro') {
      setAuthMode('register');
      setAuthModalOpen(true);
    }
  }, [pathname]);

  useEffect(() => {
    if (loginNotice) {
      setAuthMode('login');
      setAuthModalOpen(true);
    }
  }, [loginNotice]);

  const openAuthModal = (mode: 'login' | 'register' = 'login') => {
    setErrorMsg(null);
    setRegFormError(null);
    setAuthMode(mode);
    setAuthModalOpen(true);
    const targetPath = mode === 'register' ? '/registro' : '/login';
    if (pathname !== targetPath) {
      navigate(targetPath, { replace: true });
    }
    window.setTimeout(() => {
      if (mode === 'register') {
        regFirstInputRef.current?.focus({ preventScroll: true });
      } else {
        emailInputRef.current?.focus({ preventScroll: true });
      }
    }, 60);
  };

  const closeAuthModal = () => {
    setAuthModalOpen(false);
    clearLoginNotice();
    if (pathname === '/registro') {
      navigate('/login', { replace: true });
    }
  };

  const switchMode = (nextMode: 'login' | 'register') => {
    clearLoginNotice();
    setErrorMsg(null);
    setRegFormError(null);
    setAuthMode(nextMode);
    const targetPath = nextMode === 'register' ? '/registro' : '/login';
    if (pathname !== targetPath) {
      navigate(targetPath, { replace: true });
    }
    window.setTimeout(() => {
      if (nextMode === 'register') {
        regFirstInputRef.current?.focus({ preventScroll: true });
      } else {
        emailInputRef.current?.focus({ preventScroll: true });
      }
    }, 60);
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (!el) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    clearLoginNotice();
    setErrorMsg(null);

    if (websiteHoneypot.trim().length > 0) {
      setErrorMsg('No se pudo procesar la solicitud.');
      return;
    }

    if (containsXssOrInjectionPattern(correo)) {
      setErrorMsg('El correo contiene caracteres no permitidos.');
      emailInputRef.current?.focus();
      return;
    }

    const correoSanitizado = sanitizePlainText(correo, { maxLength: 160 }).toLowerCase();

    if (!correoSanitizado || !password) {
      setErrorMsg('Ingrese su correo y contraseña.');
      if (!correoSanitizado) {
        emailInputRef.current?.focus();
      } else {
        passwordInputRef.current?.focus();
      }
      return;
    }

    setSubmitting(true);
    window.setTimeout(() => {
      const res = login(correoSanitizado, password);
      setSubmitting(false);
      if (!res.ok) {
        setPassword('');
        setErrorMsg(res.mensaje);
        window.setTimeout(() => passwordInputRef.current?.focus(), 20);
      }
    }, 180);
  };

  const validateSingleField = (
    field: CampoRegistro,
    overrides?: Partial<Record<CampoRegistro, string>>
  ) => {
    const snapshot = {
      nombres: overrides?.nombres ?? regNombres,
      apellidos: overrides?.apellidos ?? regApellidos,
      documento: overrides?.documento ?? regDocumento,
      correo: overrides?.correo ?? regCorreo,
      password: overrides?.password ?? regPassword,
    };
    const res = validarDatosRegistro(snapshot);
    setRegFieldErrors((prev) => ({
      ...prev,
      [field]: res.erroresPorCampo[field],
    }));
  };

  const handleFieldBlur = (field: CampoRegistro) => {
    setRegTouched((prev) => ({ ...prev, [field]: true }));
    validateSingleField(field);
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    clearLoginNotice();
    setRegFormError(null);

    if (websiteHoneypot.trim().length > 0) {
      setRegFormError('No se pudo procesar el registro.');
      return;
    }

    const allTouched: Record<CampoRegistro, boolean> = {
      nombres: true,
      apellidos: true,
      documento: true,
      correo: true,
      password: true,
    };
    setRegTouched(allTouched);

    const validacion = validarDatosRegistro({
      nombres: regNombres,
      apellidos: regApellidos,
      documento: regDocumento,
      correo: regCorreo,
      password: regPassword,
    });

    if (!validacion.ok) {
      setRegFieldErrors(validacion.erroresPorCampo);
      setRegFormError(validacion.error ?? 'Por favor corrija los campos señalados.');
      return;
    }

    setRegFieldErrors({});
    setRegSubmitting(true);

    const res = registrarCuenta({
      nombres: sanitizePlainText(regNombres, { maxLength: 80 }),
      apellidos: sanitizePlainText(regApellidos, { maxLength: 80 }),
      documento: sanitizePlainText(regDocumento, { maxLength: 30 }),
      correo: sanitizePlainText(regCorreo, { maxLength: 160 }).toLowerCase(),
      password: regPassword,
    });

    setRegSubmitting(false);
    if (!res.ok) {
      if (res.erroresPorCampo) {
        setRegFieldErrors(res.erroresPorCampo);
      }
      setRegFormError(res.error ?? 'No se pudo completar el registro.');
    }
  };

  const prefill = (email: string, pass: string) => {
    if (authMode !== 'login') {
      switchMode('login');
    }
    setCorreo(email);
    setPassword(pass);
    setErrorMsg(null);
  };

  const cumpleLongitud = regPassword.length >= 10;
  const cumpleLetra = /[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(regPassword);
  const cumpleNumero = /[0-9]/.test(regPassword);

  const getValidatedInputClass = (field: CampoRegistro, value: string) => {
    const touched = Boolean(regTouched[field]);
    const hasError = Boolean(regFieldErrors[field]);
    const stateClass = touched
      ? hasError
        ? 'user-invalid-fallback'
        : value.trim().length > 0
        ? 'user-valid-fallback'
        : ''
      : '';
    return `${inputBaseClass} form-input-validated ${stateClass}`;
  };

  const navSections = [
    { label: 'El servicio', id: 'pantalla-que-es-el-servicio' },
    { label: 'Cómo funciona', id: 'pantalla-como-funciona-el-reporte' },
    { label: 'Coordinación', id: 'pantalla-coordinacion-y-ejecucion' },
    { label: 'Auditoría', id: 'pantalla-cierre-y-auditoria' },
  ];

  return (
    <div className="bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Sticky Transparent-to-Frosted Top Navigation Bar */}
      <header className="fixed top-0 inset-x-0 z-30 w-full border-b border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md">
        <div className="max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
          <LogoLockup onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />

          {/* Centered Section Navigation Pills */}
          <nav
            aria-label="Secciones de la plataforma"
            className="hidden lg:flex items-center gap-1"
          >
            {navSections.map((sec) => (
              <GhostButton
                key={sec.id}
                onClick={() => scrollToSection(sec.id)}
                className="!text-[14px] !font-[400] !px-4"
              >
                {sec.label}
              </GhostButton>
            ))}
          </nav>

          {/* Visible Auth Entry & Settings Icon on the right */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <PrimaryButton
              type="button"
              data-testid="btn-abrir-login-header"
              onClick={() => openAuthModal('login')}
              className="!min-h-[40px] !py-2 !px-3.5 sm:!px-5 !text-[13px] sm:!text-[14px]"
            >
              <LogIn className="hidden sm:block w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Iniciar sesión</span>
            </PrimaryButton>
            <ThemeLanguageControls />
          </div>
        </div>
        {/* Mercury-style hairline scroll progress indicator */}
        <motion.div
          aria-hidden="true"
          style={{ scaleX: smoothPageProgress, transformOrigin: '0% 50%' }}
          className="h-[2px] w-full bg-[var(--brand-primary)] opacity-85"
        />
      </header>

      {/* Full-Bleed Outer Space Hero (Black Hole in Dark Mode / High-Contrast Black Hole on White Space in Light Mode) */}
      <section
        ref={heroSectionRef}
        className={`relative isolate min-h-screen flex flex-col justify-between overflow-hidden pt-[72px] transition-colors duration-300 ${
          isLightTheme ? 'bg-[#ffffff] text-[#171721]' : 'bg-[#171721] text-[#ededf3]'
        }`}
      >
        {/* Outer Space Photographic Layer (blurred background with subtle scroll parallax) */}
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none select-none overflow-hidden">
          {isLightTheme ? (
            <>
              {/* Bright Pure-White Cosmic Sky with Delicate Stardust */}
              <motion.img
                style={{ y: heroBgY, scale: heroBgScale }}
                src="/assets/hero-space-white.jpg"
                alt=""
                className="w-full h-full object-cover object-center opacity-30 blur-[3px] will-change-transform"
              />

              {/* Crisp Pure-Black Event Horizon + Tilted Accretion Ring on Bright White Space */}
              <motion.div
                style={{ y: heroBgY, scale: heroBgScale }}
                className="absolute inset-0 flex items-center justify-center will-change-transform -translate-y-6 sm:-translate-y-8"
              >
                {/* Gravitational Lensing Outer Halo */}
                <div
                  className="absolute w-[390px] sm:w-[540px] lg:w-[660px] h-[390px] sm:h-[540px] lg:h-[660px] rounded-full opacity-55"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(10,10,18,0.22) 38%, rgba(82,102,235,0.16) 54%, rgba(255,255,255,0) 72%)',
                  }}
                />
                {/* Tilted Accretion Disk Back/Front Arc */}
                <div
                  className="absolute w-[480px] sm:w-[680px] lg:w-[860px] h-[120px] sm:h-[170px] lg:h-[210px] rounded-full -rotate-[15deg]"
                  style={{
                    border: '2px solid rgba(23, 23, 33, 0.32)',
                    boxShadow:
                      '0 0 28px 4px rgba(82, 102, 235, 0.24), inset 0 0 24px 2px rgba(23, 23, 33, 0.25)',
                  }}
                />
                <div
                  className="absolute w-[420px] sm:w-[600px] lg:w-[740px] h-[90px] sm:h-[130px] lg:h-[160px] rounded-full -rotate-[15deg]"
                  style={{
                    border: '1.5px solid rgba(82, 102, 235, 0.45)',
                  }}
                />
                {/* Pure Jet-Black Event Horizon Sphere */}
                <div
                  className="relative w-[270px] sm:w-[370px] lg:w-[450px] h-[270px] sm:h-[370px] lg:h-[450px] rounded-full bg-[#050509]"
                  style={{
                    boxShadow:
                      '0 0 0 2px rgba(82, 102, 235, 0.35), 0 0 42px 8px rgba(10, 10, 18, 0.38)',
                  }}
                />
              </motion.div>
            </>
          ) : (
            <>
              <motion.img
                style={{ y: heroBgY, scale: heroBgScale }}
                src="/assets/hero-space-blackhole.jpg"
                alt=""
                className="w-full h-full object-cover object-center blur-[8px] will-change-transform"
              />
              {/* Balanced radial contrast scrim */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 45%, rgba(23, 23, 33, 0.46) 0%, rgba(23, 23, 33, 0.78) 100%)',
                }}
              />
            </>
          )}
          <div
            className="absolute inset-x-0 bottom-0 h-[180px]"
            style={{
              background: isLightTheme
                ? 'linear-gradient(180deg, rgba(255, 255, 255, 0) 0%, var(--bg-canvas) 100%)'
                : 'linear-gradient(180deg, rgba(23, 23, 33, 0) 0%, var(--bg-canvas) 100%)',
            }}
          />
        </div>

        {/* Interactive 3D Orbiting Maintenance Objects (Gear, Wrench, Server, Facility, Hex Nuts) */}
        <Suspense fallback={null}>
          <SpaceMaintenanceHero3D
            theme={theme}
            className="absolute inset-0 z-[5] w-full h-full"
          />
        </Suspense>

        {/* Centered Editorial Stack over Outer Space Background (Scroll Recession) */}
        <div className="relative z-10 max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-8 flex-1 flex flex-col items-center justify-center text-center py-20 lg:py-24">
          {isLightTheme ? (
            /* Light Mode: Automatic white-over-black / black-over-white inversion via mix-blend-difference */
            <motion.div
              style={{ y: heroCopyY, scale: heroCopyScale, opacity: heroCopyOpacity }}
              className="relative max-w-[740px] mx-auto px-5 sm:px-8 py-4 sm:py-6 mix-blend-difference will-change-transform"
            >
              <div className="space-y-6">
                <p className="nav-label text-[#ffffff]">
                  Plataforma corporativa · Gestión de mantenimiento
                </p>
                <h1 className="text-[40px] sm:text-[52px] lg:text-[62px] leading-[1.08] tracking-[0.01em] font-[500] text-[#ffffff]">
                  Cada falla reportada, en un solo lugar.
                </h1>
                <p className="text-[17px] sm:text-[18px] leading-[1.5] font-[450] max-w-[540px] mx-auto text-[#ffffff]">
                  Registre daños en equipos, instalaciones, maquinaria o herramientas, adjunte evidencias y dé seguimiento hasta su cierre técnico.
                </p>
              </div>
            </motion.div>
          ) : (
            <motion.div
              style={{ y: heroCopyY, scale: heroCopyScale, opacity: heroCopyOpacity }}
              className="relative max-w-[740px] mx-auto px-5 sm:px-8 py-6 sm:py-8 will-change-transform"
            >
              {/* Feathered optical blur behind typography so passing 3D tools blur smoothly */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-4 sm:-inset-8 rounded-[48px] backdrop-blur-[14px]"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(23, 23, 33, 0.52) 0%, rgba(23, 23, 33, 0.20) 58%, rgba(23, 23, 33, 0) 100%)',
                  maskImage: 'radial-gradient(ellipse at center, black 46%, transparent 84%)',
                  WebkitMaskImage: 'radial-gradient(ellipse at center, black 46%, transparent 84%)',
                }}
              />
              <div className="relative z-10 space-y-6">
                <p className="nav-label text-[#c3c3cc]">
                  Plataforma corporativa · Gestión de mantenimiento
                </p>
                <h1 className="text-[40px] sm:text-[52px] lg:text-[62px] leading-[1.08] tracking-[0.01em] font-[480] text-[#ededf3]">
                  Cada falla reportada, en un solo lugar.
                </h1>
                <p className="text-[17px] sm:text-[18px] leading-[1.5] font-[400] max-w-[540px] mx-auto text-[#c3c3cc]">
                  Registre daños en equipos, instalaciones, maquinaria o herramientas, adjunte evidencias y dé seguimiento hasta su cierre técnico.
                </p>
              </div>
            </motion.div>
          )}

          {/* Primary Action & Quiet Operational Strip (scroll-synced) */}
          <motion.div
            style={{ y: heroCopyY, scale: heroCopyScale, opacity: heroCopyOpacity }}
            className="w-full flex flex-col items-center will-change-transform"
          >
            <div className="pt-5 flex flex-wrap items-center justify-center gap-3.5">
              <OutlineButton
                type="button"
                onClick={() => scrollToSection('servicio-narrativa')}
                className={
                  isLightTheme
                    ? '!px-6 !py-3 !text-[16px] !bg-white/92 !text-[#171721] !border-[#171721]/35 hover:!bg-white backdrop-blur-md'
                    : '!px-6 !py-3 !text-[16px] !text-[#ededf3] !border-[#ededf3]/65 hover:!bg-white/10'
                }
              >
                <span>Conocer el servicio</span>
                <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              </OutlineButton>
            </div>

            {/* Quiet Operational Strip at Hero Base */}
            <div className="relative mt-14 sm:mt-18 w-full max-w-[780px] mx-auto px-4 py-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-2 sm:-inset-4 rounded-[36px] backdrop-blur-[12px]"
                style={{
                  background: isLightTheme
                    ? 'radial-gradient(ellipse at center, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.34) 60%, rgba(255, 255, 255, 0) 100%)'
                    : 'radial-gradient(ellipse at center, rgba(23, 23, 33, 0.48) 0%, rgba(23, 23, 33, 0.16) 60%, rgba(23, 23, 33, 0) 100%)',
                  maskImage: 'radial-gradient(ellipse at center, black 48%, transparent 86%)',
                  WebkitMaskImage: 'radial-gradient(ellipse at center, black 48%, transparent 86%)',
                }}
              />
              <div
                className={`relative z-10 pt-7 border-t w-full grid grid-cols-1 sm:grid-cols-3 gap-6 text-center ${
                  isLightTheme ? 'border-[#171721]/14' : 'border-white/12'
                }`}
              >
            <div>
              <p
                className={`text-[21px] font-[480] tracking-[0.01em] tabular-nums ${
                  isLightTheme ? 'text-[#171721]' : 'text-[#ededf3]'
                }`}
              >
                4 tipos
              </p>
              <p
                className={`text-[13px] mt-1 leading-[1.4] ${
                  isLightTheme ? 'text-[#555568]' : 'text-[#c3c3cc]/80'
                }`}
              >
                Equipos, planta, maquinaria y herramientas
              </p>
            </div>
            <div>
              <p
                className={`text-[21px] font-[480] tracking-[0.01em] tabular-nums ${
                  isLightTheme ? 'text-[#171721]' : 'text-[#ededf3]'
                }`}
              >
                3 roles
              </p>
              <p
                className={`text-[13px] mt-1 leading-[1.4] ${
                  isLightTheme ? 'text-[#555568]' : 'text-[#c3c3cc]/80'
                }`}
              >
                Acceso separado para cliente, técnico y admin
              </p>
            </div>
            <div>
              <p
                className={`text-[21px] font-[480] tracking-[0.01em] tabular-nums ${
                  isLightTheme ? 'text-[#171721]' : 'text-[#ededf3]'
                }`}
              >
                100%
              </p>
              <p
                className={`text-[13px] mt-1 leading-[1.4] ${
                  isLightTheme ? 'text-[#555568]' : 'text-[#c3c3cc]/80'
                }`}
              >
                Historial de estados y auditoría por solicitud
              </p>
            </div>
            </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Below-the-Fold Editorial Product Showcase */}
      <ServiceScrollNarrative onBackToLogin={() => openAuthModal('login')} />

      {/* Compact Popover / Modal Window for Sign In & Registration */}
      <ModalDialog
        open={authModalOpen}
        title={authMode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
        onClose={closeAuthModal}
        maxWidth={authMode === 'login' ? 'max-w-[440px]' : 'max-w-[520px]'}
        hideTitle
      >
        <div className="space-y-5">
          {/* Pill Mode Switcher with Smooth Gliding Indicator */}
          <div
            role="tablist"
            aria-label="Opciones de acceso"
            className="grid grid-cols-2 rounded-[40px] bg-[var(--bg-canvas)] p-1 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'login'}
              onClick={() => switchMode('login')}
              className={`relative px-4 py-2 min-h-[38px] rounded-[40px] text-[13px] tracking-[0.005em] transition-colors duration-150 cursor-pointer ${
                authMode === 'login'
                  ? 'text-[var(--text-primary)] font-[480]'
                  : 'text-[var(--text-muted)] font-[400] hover:text-[var(--text-primary)]'
              }`}
            >
              {authMode === 'login' && (
                <motion.span
                  layoutId="auth-mode-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-[40px] bg-[var(--bg-subtle)]"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">Iniciar sesión</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'register'}
              onClick={() => switchMode('register')}
              data-testid="tab-crear-cuenta"
              className={`relative px-4 py-2 min-h-[38px] rounded-[40px] text-[13px] tracking-[0.005em] transition-colors duration-150 cursor-pointer ${
                authMode === 'register'
                  ? 'text-[var(--text-primary)] font-[480]'
                  : 'text-[var(--text-muted)] font-[400] hover:text-[var(--text-primary)]'
              }`}
            >
              {authMode === 'register' && (
                <motion.span
                  layoutId="auth-mode-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-[40px] bg-[var(--bg-subtle)]"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">Crear cuenta</span>
            </button>
          </div>

          {loginNotice && (
            <AlertBanner variant="warning">{loginNotice}</AlertBanner>
          )}

          <div className="relative overflow-hidden" style={{ perspective: '900px' }}>
            {/* Gravitational accretion vortex ring pulse on tab switch */}
            {!prefersReducedMotion && (
              <motion.div
                key={`vortex-ring-${authMode}`}
                aria-hidden="true"
                initial={{ opacity: 0.72, scale: 0.35, rotate: authMode === 'register' ? 0 : 180 }}
                animate={{ opacity: 0, scale: 1.35, rotate: authMode === 'register' ? 240 : -60 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute inset-0 m-auto w-[260px] h-[260px] rounded-full"
                style={{
                  border: '1.5px dashed var(--brand-primary-border)',
                  boxShadow:
                    '0 0 36px 4px var(--brand-primary-soft), inset 0 0 28px 2px var(--brand-primary-soft)',
                }}
              />
            )}

            <AnimatePresence mode="wait" initial={false}>
              {authMode === 'login' ? (
                <motion.div
                  key="auth-login"
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.68, rotate: -24, filter: 'blur(8px)' }
                  }
                  animate={{ opacity: 1, scale: 1, rotate: 0, filter: 'blur(0px)' }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.68, rotate: 24, filter: 'blur(8px)' }
                  }
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-5 origin-center will-change-transform"
                >
              {errorMsg && <AlertBanner variant="error">{errorMsg}</AlertBanner>}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '-9999px',
                    width: '1px',
                    height: '1px',
                    overflow: 'hidden',
                    opacity: 0,
                    pointerEvents: 'none',
                  }}
                >
                  <label htmlFor="login-website">Sitio web</label>
                  <input
                    id="login-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={websiteHoneypot}
                    onChange={(e) => setWebsiteHoneypot(e.target.value)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="login-correo" required>
                    Correo electrónico
                  </FieldLabel>
                  <input
                    ref={emailInputRef}
                    id="login-correo"
                    name="email"
                    type="email"
                    autoComplete="email"
                    spellCheck={false}
                    autoCapitalize="none"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    placeholder="nombre@empresa.com"
                    className={inputBaseClass}
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="login-password" required>
                    Contraseña
                  </FieldLabel>
                  <div className="relative">
                    <input
                      ref={passwordInputRef}
                      id="login-password"
                      name="password"
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      aria-invalid={Boolean(errorMsg)}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••"
                      className={`${inputBaseClass} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      aria-label={showLoginPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      aria-pressed={showLoginPassword}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-[36px] h-[36px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] rounded-full cursor-pointer transition-colors"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <FieldError message={null} />
                </div>

                <div className="pt-1 flex justify-center">
                  <PrimaryButton
                    type="submit"
                    loading={submitting}
                    className="w-full"
                  >
                    {submitting ? 'Ingresando…' : 'Ingresar'}
                  </PrimaryButton>
                </div>
              </form>

              {/* SU-08: Recuperación de contraseña directa y centrada */}
              <div
                data-testid="modulo-olvido-contrasena"
                className="pt-4 border-t border-[var(--border-subtle)] flex justify-center text-center"
              >
                <a
                  href="/recuperar-contrasena"
                  data-testid="link-cambiar-contrasena"
                  onClick={(e) => {
                    e.preventDefault();
                    clearLoginNotice();
                    setAuthModalOpen(false);
                    const targetUrl = correo.trim()
                      ? `/recuperar-contrasena?correo=${encodeURIComponent(correo.trim())}`
                      : '/recuperar-contrasena';
                    navigate(targetUrl);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 text-[13px] font-[480] text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4 transition-colors cursor-pointer"
                >
                  <span>¿Olvidó su contraseña?</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                </a>
              </div>

              {/* Collapsible Demo Accounts inside Modal */}
              <details className="rounded-[12px] bg-[var(--bg-canvas)] px-4 py-3 text-[12px] text-[var(--text-secondary)] group">
                <summary className="flex items-center justify-between gap-2 cursor-pointer font-[480] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors select-none list-none">
                  <span>Cuentas disponibles para verificación de flujo</span>
                  <ChevronDown
                    className="w-4 h-4 text-[var(--text-muted)] transition-transform duration-150 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-3">
                  {[
                    { label: 'Administrador', email: 'admin@empresa.com', pass: 'admin12345' },
                    { label: 'Empleado Técnico', email: 'tecnico@empresa.com', pass: 'Tecnico2026' },
                    { label: 'Cliente', email: 'cliente@empresa.com', pass: 'Cliente2026' },
                    { label: 'Cliente · Clave temporal', email: 'mateo.rojas@empresa.com', pass: 'Temporal2026' },
                  ].map((acc) => (
                    <div
                      key={acc.email}
                      className="flex items-center justify-between gap-2 py-0.5"
                    >
                      <div className="min-w-0">
                        <span className="font-[480] text-[var(--text-primary)]">{acc.label}</span>{' '}
                        <span className="font-mono-code text-[11px] text-[var(--text-muted)] block truncate">
                          {acc.email}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => prefill(acc.email, acc.pass)}
                        className="px-3 py-1 rounded-[40px] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--brand-primary)] hover:text-white text-[12px] font-[480] transition-colors cursor-pointer shrink-0"
                      >
                        Usar
                      </button>
                    </div>
                  ))}
                  <div className="pt-2 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={resetDemoData}
                      className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-4 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Restablecer datos iniciales</span>
                    </button>
                  </div>
                </div>
              </details>
              </motion.div>
            ) : (
              <motion.div
                key="auth-register"
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.68, rotate: 24, filter: 'blur(8px)' }
                }
                animate={{ opacity: 1, scale: 1, rotate: 0, filter: 'blur(0px)' }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.68, rotate: -24, filter: 'blur(8px)' }
                }
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4 origin-center will-change-transform"
              >
                {regFormError && <AlertBanner variant="error">{regFormError}</AlertBanner>}

              <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '-9999px',
                    width: '1px',
                    height: '1px',
                    overflow: 'hidden',
                    opacity: 0,
                    pointerEvents: 'none',
                  }}
                >
                  <label htmlFor="reg-website">Sitio web</label>
                  <input
                    id="reg-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={websiteHoneypot}
                    onChange={(e) => setWebsiteHoneypot(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <FieldLabel htmlFor="reg-nombres" required>
                      Nombre(s)
                    </FieldLabel>
                    <input
                      ref={regFirstInputRef}
                      id="reg-nombres"
                      name="given-name"
                      type="text"
                      autoComplete="given-name"
                      required
                      minLength={2}
                      value={regNombres}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRegNombres(val);
                        if (regTouched.nombres) {
                          validateSingleField('nombres', { nombres: val });
                        }
                      }}
                      onBlur={() => handleFieldBlur('nombres')}
                      aria-invalid={Boolean(regFieldErrors.nombres)}
                      aria-describedby={regFieldErrors.nombres ? 'reg-nombres-error' : undefined}
                      placeholder="Ej. Laura"
                      className={getValidatedInputClass('nombres', regNombres)}
                    />
                    {regFieldErrors.nombres && (
                      <p
                        id="reg-nombres-error"
                        data-error
                        role="alert"
                        className="mt-1.5 text-[12px] text-[var(--status-danger-text)]"
                      >
                        {regFieldErrors.nombres}
                      </p>
                    )}
                  </div>

                  <div>
                    <FieldLabel htmlFor="reg-apellidos" required>
                      Apellidos
                    </FieldLabel>
                    <input
                      id="reg-apellidos"
                      name="family-name"
                      type="text"
                      autoComplete="family-name"
                      required
                      minLength={2}
                      value={regApellidos}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRegApellidos(val);
                        if (regTouched.apellidos) {
                          validateSingleField('apellidos', { apellidos: val });
                        }
                      }}
                      onBlur={() => handleFieldBlur('apellidos')}
                      aria-invalid={Boolean(regFieldErrors.apellidos)}
                      aria-describedby={regFieldErrors.apellidos ? 'reg-apellidos-error' : undefined}
                      placeholder="Ej. Méndez"
                      className={getValidatedInputClass('apellidos', regApellidos)}
                    />
                    {regFieldErrors.apellidos && (
                      <p
                        id="reg-apellidos-error"
                        data-error
                        role="alert"
                        className="mt-1.5 text-[12px] text-[var(--status-danger-text)]"
                      >
                        {regFieldErrors.apellidos}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <FieldLabel htmlFor="reg-documento" required>
                      Documento de identidad
                    </FieldLabel>
                    <input
                      id="reg-documento"
                      name="documento"
                      type="text"
                      inputMode="numeric"
                      required
                      minLength={5}
                      value={regDocumento}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRegDocumento(val);
                        if (regTouched.documento) {
                          validateSingleField('documento', { documento: val });
                        }
                      }}
                      onBlur={() => handleFieldBlur('documento')}
                      aria-invalid={Boolean(regFieldErrors.documento)}
                      aria-describedby={regFieldErrors.documento ? 'reg-documento-error' : undefined}
                      placeholder="Ej. 1020304050"
                      className={getValidatedInputClass('documento', regDocumento)}
                    />
                    {regFieldErrors.documento && (
                      <p
                        id="reg-documento-error"
                        data-error
                        role="alert"
                        className="mt-1.5 text-[12px] text-[var(--status-danger-text)]"
                      >
                        {regFieldErrors.documento}
                      </p>
                    )}
                  </div>

                  <div>
                    <FieldLabel htmlFor="reg-correo" required>
                      Correo electrónico
                    </FieldLabel>
                    <input
                      id="reg-correo"
                      name="email"
                      type="email"
                      autoComplete="email"
                      spellCheck={false}
                      autoCapitalize="none"
                      required
                      value={regCorreo}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRegCorreo(val);
                        if (regTouched.correo) {
                          validateSingleField('correo', { correo: val });
                        }
                      }}
                      onBlur={() => handleFieldBlur('correo')}
                      aria-invalid={Boolean(regFieldErrors.correo)}
                      aria-describedby={regFieldErrors.correo ? 'reg-correo-error' : undefined}
                      placeholder="laura.mendez@empresa.com"
                      className={getValidatedInputClass('correo', regCorreo)}
                    />
                    {regFieldErrors.correo && (
                      <p
                        id="reg-correo-error"
                        data-error
                        role="alert"
                        className="mt-1.5 text-[12px] text-[var(--status-danger-text)]"
                      >
                        {regFieldErrors.correo}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <FieldLabel htmlFor="reg-password" required>
                    Contraseña
                  </FieldLabel>

                  <ul
                    id="reg-password-rules"
                    className="mb-2 flex flex-wrap gap-x-3.5 gap-y-1 text-[12px] text-[var(--text-muted)] list-none p-0"
                  >
                    <li className="inline-flex items-center gap-1.5">
                      <Check
                        className={`w-3.5 h-3.5 ${
                          cumpleLongitud
                            ? 'text-[var(--status-success-text)]'
                            : 'text-[var(--text-muted)] opacity-50'
                        }`}
                        aria-hidden="true"
                      />
                      <span className={cumpleLongitud ? 'text-[var(--text-primary)]' : ''}>
                        Mínimo 10 caracteres
                      </span>
                    </li>
                    <li className="inline-flex items-center gap-1.5">
                      <Check
                        className={`w-3.5 h-3.5 ${
                          cumpleLetra
                            ? 'text-[var(--status-success-text)]'
                            : 'text-[var(--text-muted)] opacity-50'
                        }`}
                        aria-hidden="true"
                      />
                      <span className={cumpleLetra ? 'text-[var(--text-primary)]' : ''}>
                        Al menos 1 letra
                      </span>
                    </li>
                    <li className="inline-flex items-center gap-1.5">
                      <Check
                        className={`w-3.5 h-3.5 ${
                          cumpleNumero
                            ? 'text-[var(--status-success-text)]'
                            : 'text-[var(--text-muted)] opacity-50'
                        }`}
                        aria-hidden="true"
                      />
                      <span className={cumpleNumero ? 'text-[var(--text-primary)]' : ''}>
                        Al menos 1 número
                      </span>
                    </li>
                  </ul>

                  <div className="relative">
                    <input
                      id="reg-password"
                      name="password"
                      type={showRegPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={10}
                      pattern="(?=.*[A-Za-zÁÉÍÓÚáéíóúÑñ])(?=.*[0-9]).{10,}"
                      value={regPassword}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRegPassword(val);
                        if (regTouched.password) {
                          validateSingleField('password', { password: val });
                        }
                      }}
                      onBlur={() => handleFieldBlur('password')}
                      aria-invalid={Boolean(regFieldErrors.password)}
                      aria-describedby={
                        regFieldErrors.password
                          ? 'reg-password-rules reg-password-error'
                          : 'reg-password-rules'
                      }
                      placeholder="Mínimo 10 caracteres (letras y números)"
                      className={`${getValidatedInputClass('password', regPassword)} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((prev) => !prev)}
                      aria-label={showRegPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      aria-pressed={showRegPassword}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-[36px] h-[36px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] rounded-full cursor-pointer transition-colors"
                    >
                      {showRegPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {regFieldErrors.password && (
                    <p
                      id="reg-password-error"
                      data-error
                      role="alert"
                      className="mt-1.5 text-[12px] text-[var(--status-danger-text)]"
                    >
                      {regFieldErrors.password}
                    </p>
                  )}
                </div>

                <div className="pt-2 flex flex-col items-center text-center gap-3">
                  <PrimaryButton type="submit" loading={regSubmitting} className="w-full">
                    {regSubmitting ? 'Creando cuenta…' : 'Crear cuenta'}
                  </PrimaryButton>
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="text-[13px] font-[420] text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4 cursor-pointer min-h-[36px]"
                  >
                    ¿Ya tiene cuenta? Iniciar sesión
                  </button>
                </div>
              </form>
              </motion.div>
            )}
          </AnimatePresence>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
