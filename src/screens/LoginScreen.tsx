import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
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
  OutlineButton,
  PrimaryButton,
  SurfaceCard,
} from '../components/CommonUI';
import { ThemeLanguageControls } from '../components/ThemeLanguageControls';
import { ServiceScrollNarrative } from '../components/ServiceScrollNarrative';
import { CampoRegistro, validarDatosRegistro } from '../services/domainRules';

export function LoginScreen() {
  const { pathname, navigate, login, registrarCuenta, loginNotice, clearLoginNotice, resetDemoData } = useApp();

  const [authMode, setAuthMode] = useState<'login' | 'register'>(() =>
    pathname === '/registro' ? 'register' : 'login'
  );

  // Estado de inicio de sesión
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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

  const topSectionRef = useRef<HTMLDivElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const regFirstInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (pathname === '/registro' && authMode !== 'register') {
      setAuthMode('register');
    } else if (pathname === '/login' && authMode !== 'login') {
      setAuthMode('login');
    }
  }, [pathname, authMode]);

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

  const scrollToNarrative = () => {
    const el = document.getElementById('servicio-narrativa');
    if (!el) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
  };

  const scrollToLogin = () => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (topSectionRef.current) {
      topSectionRef.current.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'start',
      });
    } else {
      window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
    }
    window.setTimeout(() => {
      if (authMode === 'register') {
        regFirstInputRef.current?.focus({ preventScroll: true });
      } else {
        emailInputRef.current?.focus({ preventScroll: true });
      }
    }, prefersReduced ? 0 : 420);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    clearLoginNotice();
    setErrorMsg(null);

    if (!correo.trim() || !password) {
      setErrorMsg('Ingrese su correo y contraseña.');
      return;
    }

    setSubmitting(true);
    window.setTimeout(() => {
      const res = login(correo, password);
      setSubmitting(false);
      if (!res.ok) {
        setPassword('');
        setErrorMsg(res.mensaje);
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
      nombres: regNombres,
      apellidos: regApellidos,
      documento: regDocumento,
      correo: regCorreo,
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

  return (
    <div className="bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Full-Bleed Blue-Hour Photographic Hero */}
      <div
        ref={topSectionRef}
        className="relative min-h-screen flex flex-col justify-between overflow-hidden"
      >
        {/* Atmospheric Alpine Blue-Hour Photography Layer */}
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none select-none">
          <img
            src="/assets/hero-blue-hour.jpg"
            alt=""
            className="w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{ background: 'var(--hero-scrim)' }}
          />
        </div>

        {/* Transparent Frosted Top Navigation Bar */}
        <header className="relative z-20 w-full border-b border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md">
          <div className="max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
            <LogoLockup />
            <div className="flex items-center gap-2.5 sm:gap-3">
              <GhostButton
                onClick={scrollToNarrative}
                className="hidden sm:inline-flex"
              >
                <span>Conocer el servicio</span>
                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
              </GhostButton>
              <ThemeLanguageControls />
            </div>
          </div>
        </header>

        {/* Main Editorial Split Composition */}
        <div className="relative z-10 max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-8 flex-1 flex items-center py-12 lg:py-16">
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Left Column: Architectural Headline & Quiet Operational Overview */}
            <div className="lg:col-span-6 space-y-7">
              <div className="space-y-4">
                <p className="nav-label text-[var(--text-secondary)]">
                  {authMode === 'register'
                    ? 'Plataforma corporativa · Registro de cliente'
                    : 'Plataforma corporativa · Acceso'}
                </p>
                <h1 className="text-[36px] sm:text-[46px] lg:text-[56px] leading-[1.08] tracking-[0.01em] font-[480] text-[var(--text-primary)]">
                  {authMode === 'register'
                    ? 'Cree su cuenta para reportar y dar seguimiento.'
                    : 'Cada falla reportada, en un solo lugar.'}
                </h1>
                <p className="text-[17px] sm:text-[18px] leading-[1.45] font-[400] text-[var(--text-secondary)] max-w-[500px]">
                  {authMode === 'register'
                    ? 'Complete sus datos para habilitar su acceso como cliente y gestionar solicitudes de mantenimiento en tiempo real.'
                    : 'Registre daños en equipos, instalaciones, maquinaria o herramientas, adjunte evidencias y dé seguimiento hasta su cierre.'}
                </p>
              </div>

              <div className="pt-6 border-t border-[var(--border-subtle)] grid grid-cols-3 gap-6 max-w-[480px]">
                <div>
                  <p className="text-[21px] font-[480] tracking-[0.01em] text-[var(--text-primary)] tabular-nums">
                    4 tipos
                  </p>
                  <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-[1.35]">
                    Equipos, planta, maquinaria y herramientas
                  </p>
                </div>
                <div>
                  <p className="text-[21px] font-[480] tracking-[0.01em] text-[var(--text-primary)] tabular-nums">
                    3 roles
                  </p>
                  <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-[1.35]">
                    Acceso separado por perfil operativo
                  </p>
                </div>
                <div>
                  <p className="text-[21px] font-[480] tracking-[0.01em] text-[var(--text-primary)] tabular-nums">
                    100%
                  </p>
                  <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-[1.35]">
                    Historial y auditoría por solicitud
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Flat Graphite Auth Card + Demo Accounts */}
            <div className="lg:col-span-6 w-full max-w-[500px] lg:ml-auto space-y-4">
              <SurfaceCard className="space-y-6">
                {/* Pill Mode Switcher */}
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
                    className={`px-4 py-2 min-h-[40px] rounded-[40px] text-[14px] tracking-[0.005em] transition-[background-color,color] duration-150 cursor-pointer ${
                      authMode === 'login'
                        ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-[480]'
                        : 'text-[var(--text-muted)] font-[400] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Iniciar sesión
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authMode === 'register'}
                    onClick={() => switchMode('register')}
                    data-testid="tab-crear-cuenta"
                    className={`px-4 py-2 min-h-[40px] rounded-[40px] text-[14px] tracking-[0.005em] transition-[background-color,color] duration-150 cursor-pointer ${
                      authMode === 'register'
                        ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-[480]'
                        : 'text-[var(--text-muted)] font-[400] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Crear cuenta
                  </button>
                </div>

                {loginNotice && (
                  <AlertBanner variant="warning">{loginNotice}</AlertBanner>
                )}

                {authMode === 'login' ? (
                  <>
                    {errorMsg && <AlertBanner variant="error">{errorMsg}</AlertBanner>}

                    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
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
                            id="login-password"
                            name="password"
                            type={showLoginPassword ? 'text' : 'password'}
                            autoComplete="current-password"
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

                      <div className="pt-1 flex flex-wrap items-center gap-3">
                        <PrimaryButton
                          type="submit"
                          loading={submitting}
                          className="flex-1 sm:flex-initial min-w-[148px]"
                        >
                          {submitting ? 'Ingresando…' : 'Ingresar'}
                        </PrimaryButton>
                        <OutlineButton
                          type="button"
                          onClick={() => switchMode('register')}
                          className="flex-1 sm:flex-initial"
                        >
                          Registrarse
                        </OutlineButton>
                      </div>
                    </form>

                    {/* SU-08: Recuperación de contraseña */}
                    <div
                      data-testid="modulo-olvido-contrasena"
                      className="pt-5 border-t border-[var(--border-subtle)] space-y-1.5"
                    >
                      <a
                        href="/recuperar-contrasena"
                        data-testid="link-cambiar-contrasena"
                        onClick={(e) => {
                          e.preventDefault();
                          clearLoginNotice();
                          const targetUrl = correo.trim()
                            ? `/recuperar-contrasena?correo=${encodeURIComponent(correo.trim())}`
                            : '/recuperar-contrasena';
                          navigate(targetUrl);
                        }}
                        className="inline-flex items-center gap-1.5 text-[14px] font-[480] text-[var(--text-primary)] hover:opacity-80 transition-opacity cursor-pointer"
                      >
                        <span>Ir a cambio y recuperación de contraseña</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                      </a>
                      <p className="text-[13px] leading-[1.45] text-[var(--text-muted)]">
                        <span className="text-[var(--text-secondary)]">
                          ¿Olvidó su contraseña?
                        </span>{' '}
                        Comuníquese con el Administrador.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    {regFormError && <AlertBanner variant="error">{regFormError}</AlertBanner>}

                    <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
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
                              className="mt-1.5 text-[13px] text-[var(--status-danger-text)]"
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
                              className="mt-1.5 text-[13px] text-[var(--status-danger-text)]"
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
                              className="mt-1.5 text-[13px] text-[var(--status-danger-text)]"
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
                              className="mt-1.5 text-[13px] text-[var(--status-danger-text)]"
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
                          className="mb-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[var(--text-muted)] list-none p-0"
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
                            className="mt-1.5 text-[13px] text-[var(--status-danger-text)]"
                          >
                            {regFieldErrors.password}
                          </p>
                        )}
                      </div>

                      <div className="pt-2 flex flex-wrap items-center gap-4">
                        <PrimaryButton type="submit" loading={regSubmitting}>
                          {regSubmitting ? 'Creando cuenta…' : 'Crear cuenta'}
                        </PrimaryButton>
                        <button
                          type="button"
                          onClick={() => switchMode('login')}
                          className="text-[14px] font-[420] text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4 cursor-pointer min-h-[40px]"
                        >
                          ¿Ya tiene cuenta? Iniciar sesión
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </SurfaceCard>

              {/* Collapsible Demo Accounts Card */}
              <details className="surface-card px-6 py-4 text-[13px] text-[var(--text-secondary)] group">
                <summary className="flex items-center justify-between gap-2 cursor-pointer font-[480] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors select-none list-none">
                  <span>Cuentas disponibles para verificación de flujo</span>
                  <ChevronDown
                    className="w-4 h-4 text-[var(--text-muted)] transition-transform duration-150 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="mt-4 space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
                  {[
                    { label: 'Administrador', email: 'admin@empresa.com', pass: 'admin12345' },
                    { label: 'Empleado Técnico', email: 'tecnico@empresa.com', pass: 'Tecnico2026' },
                    { label: 'Cliente', email: 'cliente@empresa.com', pass: 'Cliente2026' },
                    { label: 'Cliente · Clave temporal P-02', email: 'mateo.rojas@empresa.com', pass: 'Temporal2026' },
                  ].map((acc) => (
                    <div
                      key={acc.email}
                      className="flex items-center justify-between gap-3 py-1"
                    >
                      <div className="min-w-0">
                        <span className="font-[480] text-[var(--text-primary)]">{acc.label}</span>{' '}
                        <span className="font-mono-code text-[12px] text-[var(--text-muted)]">
                          ({acc.email})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => prefill(acc.email, acc.pass)}
                        className="px-3.5 py-1.5 rounded-[40px] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--brand-primary)] hover:text-white text-[12px] font-[480] transition-colors cursor-pointer shrink-0"
                      >
                        Usar
                      </button>
                    </div>
                  ))}
                  <div className="pt-3 border-t border-[var(--border-subtle)]">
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
            </div>
          </div>
        </div>

        {/* Mobile Scroll Cue */}
        <div className="relative z-10 sm:hidden px-4 pb-6 flex justify-center">
          <OutlineButton onClick={scrollToNarrative} className="!min-h-[40px] !py-1.5 !px-5 !text-[13px]">
            <span>Conocer el servicio</span>
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
          </OutlineButton>
        </div>
      </div>

      {/* Below-the-Fold Editorial Product Showcase (Mercury Sections) */}
      <ServiceScrollNarrative onBackToLogin={scrollToLogin} />
    </div>
  );
}
