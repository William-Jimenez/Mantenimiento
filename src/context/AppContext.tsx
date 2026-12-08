import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyVisualPreferences,
  getSavedUiPreferences,
  saveUiPreferences,
  UiPreferences,
} from '../services/settingsPreferences';
import {
  AnalisisIa,
  Asignacion,
  Categoria,
  DecisionRevisionIa,
  Empleado,
  EstadoNombre,
  Evidencia,
  HistorialEstado,
  PerfilUsuario,
  Prioridad,
  Recurso,
  SessionInfo,
  Solicitud,
  SolicitudFiltros,
  TipoRecurso,
  ToastMessage,
  Usuario,
} from '../types/domain';
import {
  SEED_ANALISIS_IA,
  SEED_ASIGNACIONES,
  SEED_CATEGORIAS,
  SEED_EMPLEADOS,
  SEED_EVIDENCIAS,
  SEED_HISTORIAL,
  SEED_PRIORIDADES,
  SEED_RECURSOS,
  SEED_SOLICITUDES,
  SEED_TIPOS_RECURSO,
  SEED_USUARIOS,
} from '../data/seed';
import {
  calcularHashSha256,
  CampoRegistro,
  esEstadoFinal,
  ETIQUETA_PERFIL,
  generarCodigoSolicitud,
  generarInferenciaAnalisisIa,
  hashPassword,
  obtenerTransicionesPermitidas,
  puedeAdjuntarEvidencia,
  puedeAsignarTecnico,
  puedeCrearSolicitud,
  puedeGestionarUsuarios,
  puedeRegistrarTrabajo,
  puedeVerSolicitud,
  validarDatosRegistro,
  validarPoliticaPassword,
  verificarFirmaBinariaEvidencia,
  verifyPassword,
} from '../services/domainRules';
import {
  applyLanguageToDOM,
  LANG_STORAGE_KEY,
  Language,
  THEME_STORAGE_KEY,
  ThemeMode,
  translateText,
} from '../i18n/translations';
import { apiClient } from '../services/apiClient';

const STORAGE_KEY = 'plataforma_mantenimiento_v2';
const INACTIVITY_WARNING_MS = 28 * 60 * 1000;
const INACTIVITY_EXPIRE_MS = 30 * 60 * 1000;

interface PersistedState {
  empleados: Empleado[];
  usuarios: Usuario[];
  tiposRecurso: TipoRecurso[];
  recursos: Recurso[];
  categorias: Categoria[];
  prioridades: Prioridad[];
  solicitudes: Solicitud[];
  evidencias: Evidencia[];
  asignaciones: Asignacion[];
  analisisIa: AnalisisIa[];
  historial: HistorialEstado[];
  session: SessionInfo | null;
  iaHabilitada: boolean;
}

function mergeMissingSeedById<T extends { id: number }>(
  existing: T[],
  seed: T[],
  uniqueKey?: (item: T) => string
): T[] {
  const seenIds = new Set(existing.map((i) => i.id));
  const seenKeys = uniqueKey ? new Set(existing.map((i) => uniqueKey(i).toLowerCase())) : null;
  const additions: T[] = [];
  for (const item of seed) {
    if (seenIds.has(item.id)) continue;
    if (seenKeys && seenKeys.has(uniqueKey!(item).toLowerCase())) continue;
    additions.push(item);
  }
  return additions.length > 0 ? [...existing, ...additions] : existing;
}

function mergeByIdPreserveRest<T extends { id: number }>(prev: T[], incoming: T[]): T[] {
  if (!Array.isArray(incoming) || incoming.length === 0) return prev;
  const incomingById = new Map(incoming.map((item) => [item.id, item]));
  const updated = prev.map((item) => incomingById.get(item.id) ?? item);
  const existingIds = new Set(prev.map((item) => item.id));
  const additions = incoming.filter((item) => !existingIds.has(item.id));
  return additions.length > 0 ? [...updated, ...additions] : updated;
}

/**
 * Fusiona usuarios provenientes de GET /api/bootstrap preservando el campo password local
 * cuando el servidor lo omite por seguridad.
 */
function mergeBootstrapUsuarios(
  prev: Usuario[],
  incoming: Array<Partial<Usuario> & { id: number }>,
  replaceAll: boolean
): Usuario[] {
  if (!Array.isArray(incoming) || incoming.length === 0) return prev;
  const prevById = new Map(prev.map((u) => [u.id, u]));
  const normalized = incoming.map((raw) => {
    const existing = prevById.get(raw.id);
    const seedMatch = SEED_USUARIOS.find((u) => u.id === raw.id);
    return {
      ...(seedMatch ?? {}),
      ...(existing ?? {}),
      ...raw,
      password: raw.password || existing?.password || seedMatch?.password || '',
    } as Usuario;
  });
  return replaceAll ? normalized : mergeByIdPreserveRest(prev, normalized);
}

/**
 * Fusiona solicitudes provenientes de GET /api/bootstrap preservando campos locales
 * que el backend omite por privacidad RBAC para el rol CLIENTE (como solicitanteId
 * y registradaPorUsuarioId) y garantizando version numérica válida.
 */
export function mergeBootstrapSolicitudes(
  prev: Solicitud[],
  incoming: Array<Partial<Solicitud> & { id: number }>,
  sessionContext?: { perfil: PerfilUsuario; empleadoId: number; usuarioId: number } | null
): Solicitud[] {
  if (!Array.isArray(incoming) || incoming.length === 0) return prev;

  const prevById = new Map(prev.map((item) => [item.id, item]));
  const normalizedIncoming = incoming.map((raw) => {
    const existing = prevById.get(raw.id);
    const seedMatch = SEED_SOLICITUDES.find((s) => s.id === raw.id || (raw.codigo && s.codigo === raw.codigo));
    const merged: Solicitud = {
      ...(seedMatch ?? {}),
      ...(existing ?? {}),
      ...raw,
      solicitanteId:
        typeof raw.solicitanteId === 'number'
          ? raw.solicitanteId
          : typeof existing?.solicitanteId === 'number'
          ? existing.solicitanteId
          : typeof seedMatch?.solicitanteId === 'number'
          ? seedMatch.solicitanteId
          : sessionContext?.perfil === 'CLIENTE'
          ? sessionContext.empleadoId
          : 0,
      registradaPorUsuarioId:
        typeof raw.registradaPorUsuarioId === 'number'
          ? raw.registradaPorUsuarioId
          : typeof existing?.registradaPorUsuarioId === 'number'
          ? existing.registradaPorUsuarioId
          : typeof seedMatch?.registradaPorUsuarioId === 'number'
          ? seedMatch.registradaPorUsuarioId
          : sessionContext?.usuarioId ?? 0,
      categoriaId:
        raw.categoriaId !== undefined
          ? raw.categoriaId
          : existing?.categoriaId ?? seedMatch?.categoriaId ?? null,
      prioridadId:
        raw.prioridadId !== undefined
          ? raw.prioridadId
          : existing?.prioridadId ?? seedMatch?.prioridadId ?? null,
      version:
        typeof raw.version === 'number' && Number.isFinite(raw.version)
          ? raw.version
          : typeof existing?.version === 'number' && Number.isFinite(existing.version)
          ? existing.version
          : seedMatch?.version ?? 1,
    } as Solicitud;
    return merged;
  });

  if (sessionContext?.perfil === 'ADMINISTRADOR') {
    return normalizedIncoming;
  }

  return mergeByIdPreserveRest(prev, normalizedIncoming);
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed && Array.isArray(parsed.empleados) && Array.isArray(parsed.solicitudes)) {
        const verificationSeedIds = new Set([1, 2, 4, 5]);
        if (Array.isArray(parsed.empleados)) {
          parsed.empleados = parsed.empleados.map((e) =>
            verificationSeedIds.has(e.id) ? { ...e, activo: true } : e
          );
        }
        if (Array.isArray(parsed.usuarios)) {
          parsed.usuarios = parsed.usuarios.map((u) => {
            if (!verificationSeedIds.has(u.id)) return u;
            const seedUser = SEED_USUARIOS.find((su) => su.id === u.id);
            if (!seedUser) return u;
            return {
              ...u,
              activo: true,
              password:
                u.id === 1 || u.id === 4 || !u.password ? seedUser.password : u.password,
              intentosFallidos: 0,
              bloqueadoHasta: null,
            };
          });
        }
        parsed.empleados = mergeMissingSeedById(parsed.empleados, SEED_EMPLEADOS, (e) => e.correo);
        parsed.usuarios = mergeMissingSeedById(parsed.usuarios ?? [], SEED_USUARIOS, (u) => String(u.empleadoId));
        parsed.recursos = mergeMissingSeedById(parsed.recursos ?? [], SEED_RECURSOS, (r) => r.codigo);
        // Auto-reparar solicitudes previamente guardadas sin solicitanteId o version (por sanitización anterior de CLIENTE)
        parsed.solicitudes = parsed.solicitudes.map((sol) => {
          const seedMatch = SEED_SOLICITUDES.find((s) => s.id === sol.id || s.codigo === sol.codigo);
          const repairedSolicitanteId =
            typeof sol.solicitanteId === 'number' && sol.solicitanteId > 0
              ? sol.solicitanteId
              : seedMatch?.solicitanteId ??
                (parsed.session?.perfil === 'CLIENTE' ? parsed.session.empleadoId : 0);
          const repairedVersion =
            typeof sol.version === 'number' && Number.isFinite(sol.version)
              ? sol.version
              : seedMatch?.version ?? 1;
          return {
            ...sol,
            solicitanteId: repairedSolicitanteId,
            registradaPorUsuarioId:
              typeof sol.registradaPorUsuarioId === 'number' && sol.registradaPorUsuarioId > 0
                ? sol.registradaPorUsuarioId
                : seedMatch?.registradaPorUsuarioId ?? parsed.session?.usuarioId ?? 0,
            categoriaId: sol.categoriaId !== undefined ? sol.categoriaId : seedMatch?.categoriaId ?? null,
            prioridadId: sol.prioridadId !== undefined ? sol.prioridadId : seedMatch?.prioridadId ?? null,
            version: repairedVersion,
          };
        });
        parsed.solicitudes = mergeMissingSeedById(parsed.solicitudes, SEED_SOLICITUDES, (s) => s.codigo);
        parsed.asignaciones = mergeMissingSeedById(parsed.asignaciones ?? [], SEED_ASIGNACIONES);
        parsed.analisisIa = mergeMissingSeedById(parsed.analisisIa ?? [], SEED_ANALISIS_IA);
        parsed.historial = mergeMissingSeedById(parsed.historial ?? [], SEED_HISTORIAL);
        return parsed;
      }
    }
  } catch {
    // Fallback to seed data
  }
  return {
    empleados: SEED_EMPLEADOS,
    usuarios: SEED_USUARIOS,
    tiposRecurso: SEED_TIPOS_RECURSO,
    recursos: SEED_RECURSOS,
    categorias: SEED_CATEGORIAS,
    prioridades: SEED_PRIORIDADES,
    solicitudes: SEED_SOLICITUDES,
    evidencias: SEED_EVIDENCIAS,
    asignaciones: SEED_ASIGNACIONES,
    analisisIa: SEED_ANALISIS_IA,
    historial: SEED_HISTORIAL,
    session: null,
    iaHabilitada: true,
  };
}

export type LoginResult =
  | { ok: true; debeCambiarPassword: boolean }
  | { ok: false; tipo: 'credenciales' | 'bloqueada'; mensaje: string };

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  codigo?: 'VALIDACION' | 'DUPLICADO' | 'CONFLICTO_VERSION' | 'TRANSICION_INVALIDA' | 'ACCESO_DENEGADO' | 'REGLA_NEGOCIO';
  campo?: string;
  data?: T;
}

interface AppContextValue {
  pathname: string;
  navigate: (to: string, options?: { replace?: boolean }) => void;
  currentUser: Usuario | null;
  currentEmpleado: Empleado | null;
  isAdmin: boolean;
  isTecnico: boolean;
  isCliente: boolean;
  loginNotice: string | null;
  clearLoginNotice: () => void;
  sessionExpiringSoon: boolean;
  extendSession: () => void;
  toasts: ToastMessage[];
  pushToast: (tipo: ToastMessage['tipo'], texto: string) => void;
  dismissToast: (id: string) => void;

  // Theme, Language & Accessibility Font Size
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (text: string) => string;
  fontSize: number;
  setFontSize: (size: number) => void;
  increaseFontSize: () => void;
  decreaseFontSize: () => void;
  resetFontSize: () => void;
  uiPreferences: UiPreferences;
  updateUiPreferences: (patch: Partial<UiPreferences>) => void;

  // Data collections
  empleados: Empleado[];
  usuarios: Usuario[];
  tiposRecurso: TipoRecurso[];
  recursos: Recurso[];
  categorias: Categoria[];
  prioridades: Prioridad[];
  solicitudes: Solicitud[];
  evidencias: Evidencia[];
  asignaciones: Asignacion[];
  analisisIa: AnalisisIa[];
  historial: HistorialEstado[];
  iaHabilitada: boolean;
  setIaHabilitada: (habilitada: boolean) => void;

  // Filters preserved across P-05 <-> P-06 (RC-08)
  filtrosSolicitudes: SolicitudFiltros;
  setFiltrosSolicitudes: React.Dispatch<React.SetStateAction<SolicitudFiltros>>;

  // Auth (RC-01, P-01, P-02)
  login: (correo: string, password: string) => LoginResult;
  registrarCuenta: (datos: {
    nombres: string;
    apellidos: string;
    documento: string;
    correo: string;
    password: string;
  }) => ActionResult<{ usuarioId: number }> & {
    erroresPorCampo?: Partial<Record<CampoRegistro, string>>;
  };
  logout: (motivo?: string) => void;
  cambiarPasswordInicial: (nuevaPassword: string, confirmacion: string) => ActionResult;
  solicitarCodigoRecuperacion: (
    correo: string
  ) => ActionResult<{ codigoSimulado: string; expiraEn: number }>;
  verificarCodigoRecuperacion: (correo: string, codigo: string) => ActionResult;
  restablecerPasswordPorCorreo: (
    correo: string,
    nuevaPassword: string,
    confirmacion: string,
    options?: { stayOnPage?: boolean }
  ) => ActionResult;

  // M1 Empleados & Usuarios (RS-01, RS-04)
  guardarEmpleado: (
    data: {
      id?: number;
      documento: string;
      nombres: string;
      apellidos: string;
      correo: string;
      cargo: string;
      esTecnico: boolean;
      activo: boolean;
    }
  ) => ActionResult<Empleado>;
  toggleTecnicoEmpleado: (empleadoId: number) => ActionResult<{ solicitudesActivas?: Solicitud[] }>;
  crearUsuario: (
    empleadoId: number,
    perfil: PerfilUsuario,
    nuevoRegistro?: {
      documento: string;
      nombres: string;
      apellidos: string;
      correo: string;
      cargo: string;
    },
    passwordInicial?: string
  ) => ActionResult<{ passwordTemporal: string }>;
  editarUsuario: (
    usuarioId: number,
    data: {
      nombres: string;
      apellidos: string;
      correo: string;
      cargo: string;
      perfil: PerfilUsuario;
      activo: boolean;
    }
  ) => ActionResult;
  toggleUsuarioActivo: (usuarioId: number) => ActionResult;
  cambiarPerfilUsuario: (usuarioId: number, perfil: PerfilUsuario) => ActionResult;
  restablecerPasswordUsuario: (usuarioId: number) => ActionResult<{ passwordTemporal: string }>;

  // M2 Recursos & Categorías (RS-02, RS-03)
  guardarRecurso: (
    data: {
      id?: number;
      codigo: string;
      nombre: string;
      tipoRecursoId: number;
      ubicacion: string;
      descripcion: string;
      activo: boolean;
    }
  ) => ActionResult<Recurso>;
  toggleRecursoActivo: (recursoId: number) => ActionResult;
  eliminarRecurso: (recursoId: number) => ActionResult;
  crearCategoria: (nombre: string) => ActionResult<Categoria>;
  renombrarCategoria: (id: number, nombre: string) => ActionResult;
  toggleCategoriaActiva: (id: number) => ActionResult;

  // M3, M4, M5 Solicitudes, Evidencias, Asignaciones, Estados
  obtenerNombreUsuarioActuante: (usuarioId: number) => string;
  crearSolicitud: (input: {
    submissionToken: string;
    recursoId: number;
    descripcion: string;
    solicitanteId?: number;
    archivos: Array<{
      tipo: 'FOTOGRAFIA' | 'PDF';
      nombreOriginal: string;
      tipoMime: string;
      tamanoBytes: number;
      dataUrl: string;
    }>;
  }) => ActionResult<Solicitud>;
  agregarEvidencias: (
    solicitudId: number,
    archivos: Array<{
      tipo: 'FOTOGRAFIA' | 'PDF';
      nombreOriginal: string;
      tipoMime: string;
      tamanoBytes: number;
      dataUrl: string;
    }>
  ) => ActionResult;
  asignarTecnico: (solicitudId: number, tecnicoId: number, expectedVersion: number) => ActionResult;
  registrarTrabajoRealizado: (
    solicitudId: number,
    trabajoRealizado: string,
    expectedVersion: number
  ) => ActionResult;
  cambiarEstadoSolicitud: (
    solicitudId: number,
    destino: EstadoNombre,
    motivo: string,
    expectedVersion: number
  ) => ActionResult;

  // M6 IA (F5)
  solicitarNuevoAnalisisIa: (solicitudId: number) => ActionResult;
  revisarAnalisisIa: (
    solicitudId: number,
    analisisId: number,
    decision: Exclude<DecisionRevisionIa, 'PENDIENTE'>,
    categoriaId?: number | null,
    prioridadId?: number | null
  ) => ActionResult;

  // Reset demo data
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [intendedPath, setIntendedPath] = useState<string | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [sessionExpiringSoon, setSessionExpiringSoon] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [filtrosSolicitudes, setFiltrosSolicitudes] = useState<SolicitudFiltros>({
    estados: [],
    page: 0,
  });

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
      if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches) {
        return 'light';
      }
    } catch {
      // ignore
    }
    return 'dark';
  });

  const [fontSize, setFontSizeState] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('plataforma_mantenimiento_font_size'));
      if ([14, 16, 18, 20].includes(saved)) return saved;
    } catch {
      // ignore
    }
    return 16;
  });

  const [uiPreferences, setUiPreferencesState] = useState<UiPreferences>(() =>
    getSavedUiPreferences()
  );

  const updateUiPreferences = useCallback((patch: Partial<UiPreferences>) => {
    setUiPreferencesState((prev) => {
      const next = { ...prev, ...patch };
      saveUiPreferences(next);
      return next;
    });
  }, []);

  useEffect(() => {
    applyVisualPreferences(uiPreferences, theme);
  }, [uiPreferences, theme]);

  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'es') return saved;
    } catch {
      // ignore
    }
    return 'es';
  });

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    setThemeState(nextTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const setLanguage = useCallback((nextLang: Language) => {
    setLanguageState(nextLang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // ignore
    }
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => {
      const next: Language = prev === 'es' ? 'en' : 'es';
      try {
        localStorage.setItem(LANG_STORAGE_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const t = useCallback((text: string) => translateText(text, language), [language]);

  const setFontSize = useCallback((nextSize: number) => {
    const clamped = Math.min(20, Math.max(14, nextSize));
    setFontSizeState(clamped);
    try {
      localStorage.setItem('plataforma_mantenimiento_font_size', String(clamped));
    } catch {
      // ignore
    }
  }, []);

  const increaseFontSize = useCallback(() => {
    setFontSizeState((prev) => {
      const next = Math.min(20, prev + 2);
      try {
        localStorage.setItem('plataforma_mantenimiento_font_size', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const decreaseFontSize = useCallback(() => {
    setFontSizeState((prev) => {
      const next = Math.max(14, prev - 2);
      try {
        localStorage.setItem('plataforma_mantenimiento_font_size', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const resetFontSize = useCallback(() => {
    setFontSize(16);
  }, [setFontSize]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.style.fontSize = `${fontSize}px`;
    document.documentElement.style.setProperty('--ui-text-scale', String(fontSize / 16));
  }, [fontSize]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    html.setAttribute('data-theme', theme);
    html.classList.remove('theme-dark', 'theme-light', 'dark', 'light');
    html.classList.add(theme === 'light' ? 'theme-light' : 'theme-dark', theme);
  }, [theme]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = language;
    document.title =
      language === 'en'
        ? 'OrbitaOps · Maintenance Request Platform'
        : 'OrbitaOps · Plataforma de Solicitudes de Mantenimiento';
    applyLanguageToDOM(document.body, language);

    let applying = false;
    const observer = new MutationObserver(() => {
      if (applying) return;
      applying = true;
      applyLanguageToDOM(document.body, language);
      applying = false;
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => observer.disconnect();
  }, [language, pathname]);

  const submissionCacheRef = useRef<Map<string, Solicitud>>(new Map());
  const recoveryCodesRef = useRef<
    Map<
      string,
      {
        codigo: string;
        expiraEn: number;
        intentosFallidos: number;
        verificado: boolean;
      }
    >
  >(new Map());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors on large uploaded evidence previews
    }
  }, [state]);

  // Al recargar con sesión activa y token Bearer, sincroniza estado real desde PostgreSQL/API
  useEffect(() => {
    if (!state.session || !apiClient.getAuthToken()) return;
    let active = true;
    void apiClient.getBootstrap().then((boot) => {
      if (!active || !boot.ok || !boot.data) return;
      setState((prev) => {
        const isFullAdminView = prev.session?.perfil === 'ADMINISTRADOR';
        return {
          ...prev,
          empleados: isFullAdminView
            ? boot.data!.empleados.length > 0
              ? boot.data!.empleados
              : prev.empleados
            : mergeByIdPreserveRest(prev.empleados, boot.data!.empleados),
          usuarios: mergeBootstrapUsuarios(prev.usuarios, boot.data!.usuarios, isFullAdminView),
          recursos: boot.data!.recursos.length > 0 ? boot.data!.recursos : prev.recursos,
          solicitudes: mergeBootstrapSolicitudes(
            prev.solicitudes,
            boot.data!.solicitudes,
            prev.session
          ),
          evidencias: isFullAdminView
            ? boot.data!.evidencias
            : mergeByIdPreserveRest(prev.evidencias, boot.data!.evidencias),
          asignaciones: isFullAdminView
            ? boot.data!.asignaciones
            : mergeByIdPreserveRest(prev.asignaciones, boot.data!.asignaciones),
          analisisIa: isFullAdminView
            ? boot.data!.analisisIa
            : mergeByIdPreserveRest(prev.analisisIa, boot.data!.analisisIa),
          historial: isFullAdminView
            ? boot.data!.historial
            : mergeByIdPreserveRest(prev.historial, boot.data!.historial),
        };
      });
    });
    return () => {
      active = false;
    };
  }, [state.session?.usuarioId]);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const pushToast = useCallback(
    (tipo: ToastMessage['tipo'], texto: string, durationMs = 3000) => {
      if (tipo === 'exito' && !uiPreferences.showSuccessToasts) return;
      if (tipo === 'aviso' && !uiPreferences.showInfoToasts) return;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, tipo, texto }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, Math.min(durationMs, 3000));
    },
    [uiPreferences.showInfoToasts, uiPreferences.showSuccessToasts]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const url = new URL(to, window.location.origin);
    const nextPath = url.pathname + url.search;
    if (options?.replace) {
      window.history.replaceState(null, '', nextPath);
    } else {
      window.history.pushState(null, '', nextPath);
    }
    setPathname(url.pathname);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const currentUser = useMemo(() => {
    if (!state.session) return null;
    const u = state.usuarios.find((usr) => usr.id === state.session?.usuarioId);
    if (!u || !u.activo) return null;
    return u;
  }, [state.session, state.usuarios]);

  const currentEmpleado = useMemo(() => {
    if (!currentUser) return null;
    const e = state.empleados.find((emp) => emp.id === currentUser.empleadoId);
    if (!e || !e.activo) return null;
    return e;
  }, [currentUser, state.empleados]);

  // If user or employee was deactivated while logged in (User Flow 4.7)
  useEffect(() => {
    if (state.session && (!currentUser || !currentEmpleado)) {
      apiClient.clearAuthToken();
      setState((prev) => ({ ...prev, session: null }));
      setLoginNotice('Su sesión se cerró porque el usuario fue desactivado.');
      navigate('/login', { replace: true });
    }
  }, [state.session, currentUser, currentEmpleado, navigate]);

  const logout = useCallback(
    (motivo?: string) => {
      apiClient.clearAuthToken();
      setState((prev) => ({ ...prev, session: null }));
      setSessionExpiringSoon(false);
      setIntendedPath(null);
      setLoginNotice(null);
      const mensajeToast =
        motivo && motivo !== 'Sesión cerrada'
          ? motivo
          : 'Has cerrado sesión correctamente.';
      pushToast('aviso', mensajeToast, 3000);
      navigate('/login', { replace: true });
    },
    [navigate, pushToast]
  );

  // Route guard enforcing User Flow 4.3 & RC-01 (P-01, P-02, P-03)
  useEffect(() => {
    if (!currentUser || !currentEmpleado) {
      if (
        pathname !== '/login' &&
        pathname !== '/registro' &&
        pathname !== '/recuperar-contrasena' &&
        pathname !== '/cuenta/contrasena'
      ) {
        setIntendedPath(pathname + window.location.search);
        navigate('/login', { replace: true });
      }
      return;
    }

    if (currentUser.debeCambiarPassword) {
      if (pathname !== '/cuenta/contrasena' && pathname !== '/recuperar-contrasena') {
        navigate('/cuenta/contrasena', { replace: true });
      }
      return;
    }

    if (pathname === '/login' || pathname === '/registro') {
      navigate('/', { replace: true });
    }
  }, [currentUser, currentEmpleado, pathname, navigate]);

  // Inactivity timer (28 min warning, 30 min expiry per RC-02 / 4.7)
  // Tracked via ref to avoid re-rendering AppProvider & rewriting localStorage on every scroll/key/click
  const lastActivityRef = useRef<number>(Date.now());
  const sessionActive = Boolean(state.session);

  useEffect(() => {
    if (!sessionActive) return;
    lastActivityRef.current = state.session?.ultimaActividad ?? Date.now();

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    const handleEvent = () => {
      if (!sessionExpiringSoon) {
        lastActivityRef.current = Date.now();
      }
    };
    events.forEach((ev) => window.addEventListener(ev, handleEvent, { passive: true }));

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      if (elapsed >= INACTIVITY_EXPIRE_MS) {
        apiClient.clearAuthToken();
        setSessionExpiringSoon(false);
        setLoginNotice('Su sesión expiró, inicie sesión de nuevo');
        setState((prev) => (prev.session ? { ...prev, session: null } : prev));
        navigate('/login', { replace: true });
        return;
      }
      if (elapsed >= INACTIVITY_WARNING_MS) {
        setSessionExpiringSoon(true);
      }
    }, 15000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleEvent));
      window.clearInterval(interval);
    };
  }, [sessionActive, sessionExpiringSoon, navigate]);

  const extendSession = useCallback(() => {
    lastActivityRef.current = Date.now();
    setState((prev) => {
      if (!prev.session) return prev;
      return {
        ...prev,
        session: { ...prev.session, ultimaActividad: lastActivityRef.current },
      };
    });
    setSessionExpiringSoon(false);
  }, []);

  // Async AI queue processor (Phase 5 - M6: EN_COLA -> COMPLETADO / FALLIDO)
  useEffect(() => {
    const queued = state.analisisIa.filter((a) => a.estadoAnalisis === 'EN_COLA');
    if (queued.length === 0) return;

    const timers = queued.map((item) =>
      window.setTimeout(() => {
        setState((prev) => {
          const current = prev.analisisIa.find((a) => a.id === item.id);
          if (!current || current.estadoAnalisis !== 'EN_COLA') return prev;
          const sol = prev.solicitudes.find((s) => s.id === current.solicitudId);
          const rec = sol ? prev.recursos.find((r) => r.id === sol.recursoId) : undefined;
          const evs = prev.evidencias.filter((e) => e.solicitudId === current.solicitudId);

          if (!sol || !prev.iaHabilitada) {
            return {
              ...prev,
              analisisIa: prev.analisisIa.map((a) =>
                a.id === item.id
                  ? {
                      ...a,
                      estadoAnalisis: 'FALLIDO',
                      completadoEn: new Date().toISOString(),
                      errorDetalle: 'El análisis automático fue deshabilitado antes de completarse.',
                    }
                  : a
              ),
            };
          }

          // Infer deterministic, domain-grounded classification validated against active catalogs (HU-16, HU-17)
          const inferencia = generarInferenciaAnalisisIa(
            sol.descripcion,
            rec?.nombre ?? '',
            rec?.codigo ?? '',
            evs.length,
            prev.categorias,
            prev.prioridades
          );

          return {
            ...prev,
            analisisIa: prev.analisisIa.map((a) =>
              a.id === item.id
                ? {
                    ...a,
                    estadoAnalisis: 'COMPLETADO',
                    tipoDano: inferencia.tipoDano,
                    descripcionObservada: inferencia.descripcionObservada,
                    categoriaSugeridaId: inferencia.categoriaSugeridaId,
                    prioridadSugeridaId: inferencia.prioridadSugeridaId,
                    modelo: inferencia.modelo,
                    completadoEn: new Date().toISOString(),
                    errorDetalle: null,
                  }
                : a
            ),
          };
        });
      }, 3500)
    );

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [state.analisisIa]);

  const login = useCallback(
    (correo: string, password: string): LoginResult => {
      const rawNormalized = correo.trim().toLowerCase();
      const normalized =
        rawNormalized === 'empleado@empresa.com' ? 'cliente@empresa.com' : rawNormalized;
      const empleado = state.empleados.find((e) => e.correo.toLowerCase() === normalized);
      const usuario = empleado
        ? state.usuarios.find((u) => u.empleadoId === empleado.id)
        : undefined;

      // Generic error if user/employee doesn't exist or is deactivated (E-01 / E-03)
      if (!empleado || !usuario || !empleado.activo || !usuario.activo) {
        return {
          ok: false,
          tipo: 'credenciales',
          mensaje: 'Correo o contraseña incorrectos',
        };
      }

      // Check lockout (E-02)
      if (usuario.bloqueadoHasta && new Date(usuario.bloqueadoHasta).getTime() > Date.now()) {
        return {
          ok: false,
          tipo: 'bloqueada',
          mensaje: 'Cuenta bloqueada temporalmente. Intente de nuevo en 15 minutos',
        };
      }

      if (!verifyPassword(password, usuario.password)) {
        const nuevosIntentos = usuario.intentosFallidos + 1;
        const bloqueadoHasta =
          nuevosIntentos >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;

        setState((prev) => ({
          ...prev,
          usuarios: prev.usuarios.map((u) =>
            u.id === usuario.id
              ? {
                  ...u,
                  intentosFallidos: nuevosIntentos,
                  bloqueadoHasta,
                }
              : u
          ),
        }));

        if (bloqueadoHasta) {
          return {
            ok: false,
            tipo: 'bloqueada',
            mensaje: 'Cuenta bloqueada temporalmente. Intente de nuevo en 15 minutos',
          };
        }

        return {
          ok: false,
          tipo: 'credenciales',
          mensaje: 'Correo o contraseña incorrectos',
        };
      }

      const nowIso = new Date().toISOString();
      const nowMs = Date.now();
      setState((prev) => ({
        ...prev,
        usuarios: prev.usuarios.map((u) =>
          u.id === usuario.id
            ? {
                ...u,
                intentosFallidos: 0,
                bloqueadoHasta: null,
                ultimoAcceso: nowIso,
              }
            : u
        ),
        session: {
          usuarioId: usuario.id,
          empleadoId: empleado.id,
          perfil: usuario.perfil,
          esTecnico: empleado.esTecnico,
          iniciadaEn: nowMs,
          ultimaActividad: nowMs,
        },
      }));
      setLoginNotice(null);

      // Limpiar cualquier JWT de una sesión anterior antes de autenticar con la API
      apiClient.clearAuthToken();

      // Sincroniza sesión con la API REST y luego hidrata el estado desde PostgreSQL/API
      void apiClient.login(normalized, password).then(async (loginRes) => {
        if (!loginRes.ok) return;
        const boot = await apiClient.getBootstrap();
        if (boot.ok && boot.data) {
          setState((prev) => {
            const isFullAdminView = usuario.perfil === 'ADMINISTRADOR';
            return {
              ...prev,
              empleados: isFullAdminView
                ? boot.data!.empleados.length > 0
                  ? boot.data!.empleados
                  : prev.empleados
                : mergeByIdPreserveRest(prev.empleados, boot.data!.empleados),
              usuarios: mergeBootstrapUsuarios(prev.usuarios, boot.data!.usuarios, isFullAdminView),
              recursos: boot.data!.recursos.length > 0 ? boot.data!.recursos : prev.recursos,
              solicitudes: mergeBootstrapSolicitudes(
                prev.solicitudes,
                boot.data!.solicitudes,
                {
                  perfil: usuario.perfil,
                  empleadoId: empleado.id,
                  usuarioId: usuario.id,
                }
              ),
              evidencias: isFullAdminView
                ? boot.data!.evidencias
                : mergeByIdPreserveRest(prev.evidencias, boot.data!.evidencias),
              asignaciones: isFullAdminView
                ? boot.data!.asignaciones
                : mergeByIdPreserveRest(prev.asignaciones, boot.data!.asignaciones),
              analisisIa: isFullAdminView
                ? boot.data!.analisisIa
                : mergeByIdPreserveRest(prev.analisisIa, boot.data!.analisisIa),
              historial: isFullAdminView
                ? boot.data!.historial
                : mergeByIdPreserveRest(prev.historial, boot.data!.historial),
            };
          });
        }
      });

      if (usuario.debeCambiarPassword) {
        navigate('/cuenta/contrasena', { replace: true });
      } else if (intendedPath && intendedPath !== '/login') {
        const target = intendedPath;
        setIntendedPath(null);
        navigate(target, { replace: true });
      } else {
        navigate('/', { replace: true });
      }

      return { ok: true, debeCambiarPassword: usuario.debeCambiarPassword };
    },
    [state.empleados, state.usuarios, intendedPath, navigate]
  );

  const registrarCuenta: AppContextValue['registrarCuenta'] = useCallback(
    (datos) => {
      try {
        const validacion = validarDatosRegistro(datos);
        if (!validacion.ok || !validacion.datos) {
          return {
            ok: false,
            codigo: 'VALIDACION',
            campo: validacion.campo,
            error: validacion.error ?? 'Verifique los campos obligatorios.',
            erroresPorCampo: validacion.erroresPorCampo,
          };
        }

        const clean = validacion.datos;

        const correoExistente = state.empleados.find(
          (e) => e.correo.toLowerCase() === clean.correo
        );
        if (correoExistente) {
          return {
            ok: false,
            codigo: 'DUPLICADO',
            campo: 'correo',
            error: 'Ya existe una cuenta registrada con este correo electrónico.',
            erroresPorCampo: {
              correo: 'Ya existe una cuenta registrada con este correo electrónico.',
            },
          };
        }

        const docExistente = state.empleados.find(
          (e) => e.documento.toLowerCase() === clean.documento.toLowerCase()
        );
        if (docExistente) {
          return {
            ok: false,
            codigo: 'DUPLICADO',
            campo: 'documento',
            error: 'Ya existe un usuario registrado con este documento de identidad.',
            erroresPorCampo: {
              documento: 'Ya existe un usuario registrado con este documento de identidad.',
            },
          };
        }

        const passwordHasheada = hashPassword(clean.password);
        const nowIso = new Date().toISOString();
        const nowMs = Date.now();
        const nextEmpId = Math.max(0, ...state.empleados.map((e) => e.id)) + 1;
        const nextUsrId = Math.max(0, ...state.usuarios.map((u) => u.id)) + 1;

        const nuevoEmpleado: Empleado = {
          id: nextEmpId,
          documento: clean.documento,
          nombres: clean.nombres,
          apellidos: clean.apellidos,
          correo: clean.correo,
          cargo: 'Cliente',
          esTecnico: false,
          activo: true,
          creadoEn: nowIso,
          actualizadoEn: nowIso,
        };

        const nuevoUsuario: Usuario = {
          id: nextUsrId,
          empleadoId: nextEmpId,
          perfil: 'CLIENTE',
          password: passwordHasheada,
          debeCambiarPassword: false,
          activo: true,
          intentosFallidos: 0,
          bloqueadoHasta: null,
          ultimoAcceso: nowIso,
          creadoEn: nowIso,
        };

        setState((prev) => ({
          ...prev,
          empleados: [...prev.empleados, nuevoEmpleado],
          usuarios: [...prev.usuarios, nuevoUsuario],
          session: {
            usuarioId: nuevoUsuario.id,
            empleadoId: nuevoEmpleado.id,
            perfil: 'CLIENTE',
            esTecnico: false,
            iniciadaEn: nowMs,
            ultimaActividad: nowMs,
          },
        }));

        setLoginNotice(null);
        void apiClient.register({
          nombres: clean.nombres,
          apellidos: clean.apellidos,
          documento: clean.documento,
          correo: clean.correo,
          password: clean.password,
        });
        pushToast('exito', `Cuenta creada exitosamente. Bienvenido/a, ${clean.nombres}.`);
        navigate('/', { replace: true });

        return {
          ok: true,
          data: { usuarioId: nuevoUsuario.id },
        };
      } catch {
        return {
          ok: false,
          error: 'No fue posible procesar el registro en este momento. Intente nuevamente.',
        };
      }
    },
    [state.empleados, state.usuarios, navigate, pushToast]
  );

  const cambiarPasswordInicial = useCallback(
    (nuevaPassword: string, confirmacion: string): ActionResult => {
      if (!currentUser) {
        return { ok: false, error: 'Sesión no válida' };
      }
      const policyError = validarPoliticaPassword(nuevaPassword);
      if (policyError) {
        return { ok: false, codigo: 'VALIDACION', campo: 'nuevaPassword', error: policyError };
      }
      if (nuevaPassword !== confirmacion) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'confirmacion',
          error: 'Las contraseñas no coinciden.',
        };
      }
      if (verifyPassword(nuevaPassword, currentUser.password)) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'nuevaPassword',
          error: 'Debe elegir una contraseña distinta a la actual.',
        };
      }

      const passwordHasheada = hashPassword(nuevaPassword);
      setState((prev) => ({
        ...prev,
        usuarios: prev.usuarios.map((u) =>
          u.id === currentUser.id
            ? { ...u, password: passwordHasheada, debeCambiarPassword: false }
            : u
        ),
      }));

      pushToast('exito', 'Contraseña actualizada correctamente.');
      const target =
        intendedPath &&
        intendedPath !== '/login' &&
        intendedPath !== '/recuperar-contrasena' &&
        intendedPath !== '/cuenta/contrasena'
          ? intendedPath
          : '/';
      setIntendedPath(null);
      navigate(target, { replace: true });
      return { ok: true };
    },
    [currentUser, intendedPath, navigate, pushToast]
  );

  const solicitarCodigoRecuperacion = useCallback(
    (correo: string): ActionResult<{ codigoSimulado: string; expiraEn: number }> => {
      const cleanCorreo = correo.trim().toLowerCase();
      if (!cleanCorreo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanCorreo)) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'correo',
          error: 'Ingrese un correo electrónico válido.',
        };
      }

      const normalized =
        cleanCorreo === 'empleado@empresa.com' ? 'cliente@empresa.com' : cleanCorreo;
      const empleado = state.empleados.find(
        (e) => e.correo.toLowerCase() === normalized && e.activo
      );
      const usuario = empleado
        ? state.usuarios.find((u) => u.empleadoId === empleado.id && u.activo)
        : undefined;

      if (!empleado || !usuario) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'correo',
          error:
            'Este correo electrónico no se encuentra registrado en el sistema. Puede crear una cuenta nueva o comunicarse con soporte técnico / el Administrador.',
        };
      }

      // Generar código OTP de 6 dígitos numéricos con vigencia de 10 minutos
      const codigo = String(Math.floor(100000 + Math.random() * 900000));
      const expiraEn = Date.now() + 10 * 60 * 1000;

      recoveryCodesRef.current.set(normalized, {
        codigo,
        expiraEn,
        intentosFallidos: 0,
        verificado: false,
      });

      return {
        ok: true,
        data: {
          codigoSimulado: codigo,
          expiraEn,
        },
      };
    },
    [state.empleados, state.usuarios]
  );

  const verificarCodigoRecuperacion = useCallback(
    (correo: string, codigoInput: string): ActionResult => {
      const cleanCorreo = correo.trim().toLowerCase();
      const normalized =
        cleanCorreo === 'empleado@empresa.com' ? 'cliente@empresa.com' : cleanCorreo;
      const cleanCodigo = codigoInput.trim();

      if (!/^\d{6}$/.test(cleanCodigo)) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'codigo',
          error: 'Ingrese el código numérico de 6 dígitos enviado a su correo.',
        };
      }

      const record = recoveryCodesRef.current.get(normalized);
      if (!record) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'codigo',
          error: 'No hay un código activo para este correo. Solicite el reenvío de un nuevo código.',
        };
      }

      if (Date.now() > record.expiraEn) {
        recoveryCodesRef.current.delete(normalized);
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'codigo',
          error: 'El código de verificación ha expirado (validez de 10 minutos). Solicite un nuevo código.',
        };
      }

      if (record.codigo !== cleanCodigo) {
        record.intentosFallidos += 1;
        if (record.intentosFallidos >= 5) {
          recoveryCodesRef.current.delete(normalized);
          return {
            ok: false,
            codigo: 'VALIDACION',
            campo: 'codigo',
            error:
              'Ha superado el número máximo de intentos permitidos (5). Por seguridad, el código fue invalidado; solicite uno nuevo.',
          };
        }
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'codigo',
          error: `El código ingresado es incorrecto. Verifique los 6 dígitos o reenvíe un nuevo código (intento ${record.intentosFallidos} de 5).`,
        };
      }

      record.verificado = true;
      return { ok: true };
    },
    []
  );

  const restablecerPasswordPorCorreo = useCallback(
    (
      correo: string,
      nuevaPassword: string,
      confirmacion: string,
      options?: { stayOnPage?: boolean }
    ): ActionResult => {
      const cleanCorreo = correo.trim().toLowerCase();
      if (!cleanCorreo) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'correo',
          error: 'Ingrese el correo electrónico asociado a su cuenta.',
        };
      }

      const normalized =
        cleanCorreo === 'empleado@empresa.com' ? 'cliente@empresa.com' : cleanCorreo;
      const empleado = state.empleados.find(
        (e) => e.correo.toLowerCase() === normalized && e.activo
      );
      const usuario = empleado
        ? state.usuarios.find((u) => u.empleadoId === empleado.id && u.activo)
        : undefined;

      if (!empleado || !usuario) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'correo',
          error: 'No se encontró una cuenta activa asociada a este correo electrónico.',
        };
      }

      const recoveryRecord = recoveryCodesRef.current.get(normalized);
      if (!recoveryRecord || !recoveryRecord.verificado || Date.now() > recoveryRecord.expiraEn) {
        if (recoveryRecord && Date.now() > recoveryRecord.expiraEn) {
          recoveryCodesRef.current.delete(normalized);
        }
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'codigo',
          error: 'Debe verificar un código de recuperación vigente antes de restablecer la contraseña.',
        };
      }

      const policyError = validarPoliticaPassword(nuevaPassword);
      if (policyError) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'nuevaPassword',
          error: policyError,
        };
      }

      if (nuevaPassword !== confirmacion) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'confirmacion',
          error: 'Las contraseñas no coinciden.',
        };
      }

      const passwordHasheada = hashPassword(nuevaPassword);
      recoveryCodesRef.current.delete(normalized);

      setState((prev) => ({
        ...prev,
        usuarios: prev.usuarios.map((u) =>
          u.id === usuario.id
            ? {
                ...u,
                password: passwordHasheada,
                debeCambiarPassword: false,
                intentosFallidos: 0,
                bloqueadoHasta: null,
              }
            : u
        ),
      }));

      setLoginNotice(
        'Tu contraseña ha sido restablecida con éxito. Ya puedes iniciar sesión con tu nueva clave.'
      );
      pushToast('exito', 'Tu contraseña ha sido restablecida con éxito.');
      if (!options?.stayOnPage) {
        navigate('/login', { replace: true });
      }
      return { ok: true };
    },
    [state.empleados, state.usuarios, navigate, pushToast]
  );

  const guardarEmpleado: AppContextValue['guardarEmpleado'] = useCallback(
    (data) => {
      if (!currentUser || currentUser.perfil !== 'ADMINISTRADOR') {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'No tiene permiso para esta acción.' };
      }

      const docClean = data.documento.trim();
      const correoClean = data.correo.trim().toLowerCase();
      if (!docClean || !data.nombres.trim() || !data.apellidos.trim() || !correoClean || !data.cargo.trim()) {
        return { ok: false, codigo: 'VALIDACION', error: 'Complete todos los campos obligatorios.' };
      }

      const dupDoc = state.empleados.find(
        (e) => e.documento.toLowerCase() === docClean.toLowerCase() && e.id !== data.id
      );
      if (dupDoc) {
        return {
          ok: false,
          codigo: 'DUPLICADO',
          campo: 'documento',
          error: 'Ya existe un empleado con este documento de identidad.',
        };
      }

      const dupCorreo = state.empleados.find(
        (e) => e.correo.toLowerCase() === correoClean && e.id !== data.id
      );
      if (dupCorreo) {
        return {
          ok: false,
          codigo: 'DUPLICADO',
          campo: 'correo',
          error: 'Ya existe un empleado registrado con este correo.',
        };
      }

      // Check technician guard if unmarking esTecnico or deactivating (HU-03, RS-01)
      if (data.id) {
        const existing = state.empleados.find((e) => e.id === data.id);
        if (existing && existing.esTecnico && (!data.esTecnico || !data.activo)) {
          const asignacionesActivas = state.asignaciones.filter(
            (a) => a.vigente && a.tecnicoId === existing.id
          );
          const solicitudesActivas = asignacionesActivas
            .map((a) => state.solicitudes.find((s) => s.id === a.solicitudId))
            .filter(
              (s): s is Solicitud =>
                !!s && (s.estado === 'Asignada' || s.estado === 'En proceso')
            );
          if (solicitudesActivas.length > 0) {
            return {
              ok: false,
              codigo: 'REGLA_NEGOCIO',
              error: `El técnico tiene ${solicitudesActivas.length} solicitud(es) en estado Asignada o En proceso (${solicitudesActivas
                .map((s) => s.codigo)
                .join(', ')}). Reasígnelas antes de continuar.`,
            };
          }
        }
      }

      const now = new Date().toISOString();
      if (data.id) {
        let updatedEmp!: Empleado;
        setState((prev) => ({
          ...prev,
          empleados: prev.empleados.map((e) => {
            if (e.id !== data.id) return e;
            updatedEmp = {
              ...e,
              documento: docClean,
              nombres: data.nombres.trim(),
              apellidos: data.apellidos.trim(),
              correo: correoClean,
              cargo: data.cargo.trim(),
              esTecnico: data.esTecnico,
              activo: data.activo,
              actualizadoEn: now,
            };
            return updatedEmp;
          }),
        }));
        pushToast('exito', 'Empleado actualizado correctamente.');
        void apiClient.updateEmpleado(data.id, {
          documento: docClean,
          nombres: data.nombres.trim(),
          apellidos: data.apellidos.trim(),
          correo: correoClean,
          cargo: data.cargo.trim(),
          esTecnico: data.esTecnico,
          activo: data.activo,
        });
        return { ok: true, data: updatedEmp };
      }

      const nextId = Math.max(0, ...state.empleados.map((e) => e.id)) + 1;
      const nuevo: Empleado = {
        id: nextId,
        documento: docClean,
        nombres: data.nombres.trim(),
        apellidos: data.apellidos.trim(),
        correo: correoClean,
        cargo: data.cargo.trim(),
        esTecnico: data.esTecnico,
        activo: data.activo,
        creadoEn: now,
        actualizadoEn: now,
      };
      setState((prev) => ({
        ...prev,
        empleados: [...prev.empleados, nuevo],
      }));
      pushToast('exito', 'Empleado registrado correctamente.');
      void apiClient.createEmpleado({
        documento: docClean,
        nombres: data.nombres.trim(),
        apellidos: data.apellidos.trim(),
        correo: correoClean,
        cargo: data.cargo.trim(),
        esTecnico: data.esTecnico,
      });
      return { ok: true, data: nuevo };
    },
    [currentUser, state.empleados, state.asignaciones, state.solicitudes, pushToast]
  );

  const toggleTecnicoEmpleado = useCallback(
    (empleadoId: number): ActionResult<{ solicitudesActivas?: Solicitud[] }> => {
      if (!currentUser || currentUser.perfil !== 'ADMINISTRADOR') {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Acceso denegado.' };
      }
      const emp = state.empleados.find((e) => e.id === empleadoId);
      if (!emp) return { ok: false, error: 'Empleado no encontrado.' };

      if (emp.esTecnico) {
        const asignacionesActivas = state.asignaciones.filter(
          (a) => a.vigente && a.tecnicoId === emp.id
        );
        const solicitudesActivas = asignacionesActivas
          .map((a) => state.solicitudes.find((s) => s.id === a.solicitudId))
          .filter(
            (s): s is Solicitud =>
              !!s && (s.estado === 'Asignada' || s.estado === 'En proceso')
          );

        if (solicitudesActivas.length > 0) {
          return {
            ok: false,
            codigo: 'REGLA_NEGOCIO',
            error: `No se puede desmarcar como técnico: tiene solicitudes activas (${solicitudesActivas
              .map((s) => s.codigo)
              .join(', ')}). Reasígnelas antes de confirmar.`,
            data: { solicitudesActivas },
          };
        }
      }

      setState((prev) => ({
        ...prev,
        empleados: prev.empleados.map((e) =>
          e.id === empleadoId
            ? { ...e, esTecnico: !e.esTecnico, actualizadoEn: new Date().toISOString() }
            : e
        ),
      }));
      pushToast(
        'exito',
        emp.esTecnico ? `${emp.nombres} ya no figura como técnico.` : `${emp.nombres} marcado como técnico.`
      );
      void apiClient.toggleTecnicoEmpleado(empleadoId, !emp.esTecnico);
      return { ok: true };
    },
    [currentUser, state.empleados, state.asignaciones, state.solicitudes, pushToast]
  );

  const crearUsuario: AppContextValue['crearUsuario'] = useCallback(
    (empleadoId, perfil, nuevoRegistro, passwordInicial): ActionResult<{ passwordTemporal: string }> => {
      if (!puedeGestionarUsuarios(currentUser)) {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Acceso denegado: solo el Administrador puede gestionar usuarios.' };
      }

      const cleanInitPass = passwordInicial?.trim() ?? '';
      if (cleanInitPass && cleanInitPass.length < 8) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          error: 'La contraseña inicial debe tener al menos 8 caracteres.',
        };
      }

      const passwordTemporal =
        cleanInitPass || `Temp${Math.floor(100000 + Math.random() * 899999)}a`;
      const passwordHasheada = hashPassword(passwordTemporal);

      const now = new Date().toISOString();
      let targetEmpId = empleadoId;
      let nombreCompleto = '';

      if (nuevoRegistro) {
        const docClean = nuevoRegistro.documento.trim();
        const nombresClean = nuevoRegistro.nombres.trim();
        const apellidosClean = nuevoRegistro.apellidos.trim();
        const correoClean = nuevoRegistro.correo.trim().toLowerCase();
        const cargoClean =
          nuevoRegistro.cargo.trim() ||
          (perfil === 'CLIENTE'
            ? 'Cliente'
            : perfil === 'EMPLEADO'
            ? 'Técnico de Mantenimiento'
            : 'Administrador');

        if (!docClean || !nombresClean || !apellidosClean || !correoClean) {
          return {
            ok: false,
            codigo: 'VALIDACION',
            error: 'Complete documento, nombres, apellidos y correo electrónico.',
          };
        }

        if (state.empleados.some((e) => e.documento.toLowerCase() === docClean.toLowerCase())) {
          return {
            ok: false,
            codigo: 'DUPLICADO',
            error: 'Ya existe un registro con ese documento de identidad.',
          };
        }

        if (state.empleados.some((e) => e.correo.toLowerCase() === correoClean)) {
          return {
            ok: false,
            codigo: 'DUPLICADO',
            error: 'Ya existe un usuario o registro con ese correo electrónico.',
          };
        }

        targetEmpId = Math.max(0, ...state.empleados.map((e) => e.id)) + 1;
        nombreCompleto = `${nombresClean} ${apellidosClean}`;
        const nuevoEmp: Empleado = {
          id: targetEmpId,
          documento: docClean,
          nombres: nombresClean,
          apellidos: apellidosClean,
          correo: correoClean,
          cargo: cargoClean,
          esTecnico: perfil === 'EMPLEADO',
          activo: true,
          creadoEn: now,
          actualizadoEn: now,
        };

        const nextId = Math.max(0, ...state.usuarios.map((u) => u.id)) + 1;
        const nuevo: Usuario = {
          id: nextId,
          empleadoId: targetEmpId,
          perfil,
          password: passwordHasheada,
          debeCambiarPassword: true,
          intentosFallidos: 0,
          bloqueadoHasta: null,
          ultimoAcceso: null,
          activo: true,
          creadoEn: now,
        };

        setState((prev) => ({
          ...prev,
          empleados: [...prev.empleados, nuevoEmp],
          usuarios: [...prev.usuarios, nuevo],
        }));
        pushToast('exito', `Usuario (${ETIQUETA_PERFIL[perfil]}) creado para ${nombreCompleto}.`);
        void apiClient
          .createEmpleado({
            documento: docClean,
            nombres: nombresClean,
            apellidos: apellidosClean,
            correo: correoClean,
            cargo: cargoClean,
            esTecnico: perfil === 'EMPLEADO',
          })
          .then((empRes) =>
            apiClient.createUsuario({
              empleadoId: empRes.data?.id ?? targetEmpId,
              perfil,
              password: passwordTemporal,
              activo: true,
            })
          );
        return { ok: true, data: { passwordTemporal } };
      }

      const emp = state.empleados.find((e) => e.id === targetEmpId);
      if (!emp) return { ok: false, error: 'Persona no encontrada.' };
      if (state.usuarios.some((u) => u.empleadoId === targetEmpId)) {
        return { ok: false, codigo: 'DUPLICADO', error: 'Este registro ya tiene un usuario asociado.' };
      }

      const nextId = Math.max(0, ...state.usuarios.map((u) => u.id)) + 1;
      const nuevo: Usuario = {
        id: nextId,
        empleadoId: targetEmpId,
        perfil,
        password: passwordHasheada,
        debeCambiarPassword: true,
        intentosFallidos: 0,
        bloqueadoHasta: null,
        ultimoAcceso: null,
        activo: true,
        creadoEn: now,
      };
      setState((prev) => ({
        ...prev,
        empleados: prev.empleados.map((e) =>
          e.id === targetEmpId
            ? { ...e, esTecnico: e.esTecnico || perfil === 'EMPLEADO', actualizadoEn: now }
            : e
        ),
        usuarios: [...prev.usuarios, nuevo],
      }));
      pushToast('exito', `Usuario (${ETIQUETA_PERFIL[perfil]}) creado para ${emp.nombres} ${emp.apellidos}.`);
      void apiClient.createUsuario({
        empleadoId: targetEmpId,
        perfil,
        password: passwordTemporal,
        activo: true,
      });
      return { ok: true, data: { passwordTemporal } };
    },
    [currentUser, state.empleados, state.usuarios, pushToast]
  );

  const editarUsuario: AppContextValue['editarUsuario'] = useCallback(
    (usuarioId, data) => {
      if (!puedeGestionarUsuarios(currentUser)) {
        return {
          ok: false,
          codigo: 'ACCESO_DENEGADO',
          error: 'Acceso denegado: solo el Administrador puede editar usuarios.',
        };
      }
      const usr = state.usuarios.find((u) => u.id === usuarioId);
      if (!usr) return { ok: false, error: 'Usuario no encontrado.' };

      const nombresClean = data.nombres.trim();
      const apellidosClean = data.apellidos.trim();
      const correoClean = data.correo.trim().toLowerCase();
      const cargoClean = data.cargo.trim();

      if (!nombresClean || !apellidosClean || !correoClean) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          error: 'Nombres, apellidos y correo electrónico son obligatorios.',
        };
      }

      const dupCorreo = state.empleados.find(
        (e) => e.correo.toLowerCase() === correoClean && e.id !== usr.empleadoId
      );
      if (dupCorreo) {
        return {
          ok: false,
          codigo: 'DUPLICADO',
          error: 'Ya existe otro usuario con este correo electrónico.',
        };
      }

      if (
        usr.perfil === 'ADMINISTRADOR' &&
        (data.perfil !== 'ADMINISTRADOR' || !data.activo) &&
        usr.activo
      ) {
        const adminsActivos = state.usuarios.filter(
          (u) => u.activo && u.perfil === 'ADMINISTRADOR'
        );
        if (adminsActivos.length <= 1) {
          return {
            ok: false,
            codigo: 'REGLA_NEGOCIO',
            error: 'No se puede desactivar ni degradar al último Administrador activo.',
          };
        }
      }

      // HU-03: Impedir retiro de función técnica o inactivación si tiene órdenes en Asignada o En proceso
      const empActual = state.empleados.find((e) => e.id === usr.empleadoId);
      const nuevoEsTecnico = data.perfil === 'EMPLEADO' || (empActual?.esTecnico && data.perfil === 'ADMINISTRADOR');
      if (empActual && empActual.esTecnico && (!nuevoEsTecnico || !data.activo)) {
        const solicitudesActivas = state.asignaciones
          .filter((a) => a.vigente && a.tecnicoId === empActual.id)
          .map((a) => state.solicitudes.find((s) => s.id === a.solicitudId))
          .filter((s): s is Solicitud => !!s && (s.estado === 'Asignada' || s.estado === 'En proceso'));
        if (solicitudesActivas.length > 0) {
          return {
            ok: false,
            codigo: 'REGLA_NEGOCIO',
            error: `El técnico tiene ${solicitudesActivas.length} solicitud(es) activa(s) (${solicitudesActivas
              .map((s) => s.codigo)
              .join(', ')}). Reasígnelas antes de retirar su función técnica o desactivarlo.`,
          };
        }
      }

      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        usuarios: prev.usuarios.map((u) =>
          u.id === usuarioId
            ? { ...u, perfil: data.perfil, activo: data.activo }
            : u
        ),
        empleados: prev.empleados.map((e) =>
          e.id === usr.empleadoId
            ? {
                ...e,
                nombres: nombresClean,
                apellidos: apellidosClean,
                correo: correoClean,
                cargo: cargoClean || e.cargo,
                esTecnico: Boolean(nuevoEsTecnico),
                activo: data.activo,
                actualizadoEn: now,
              }
            : e
        ),
      }));

      pushToast('exito', 'Datos y rol del usuario actualizados.');
      void apiClient.updateUsuario(usuarioId, {
        nombres: nombresClean,
        apellidos: apellidosClean,
        correo: correoClean,
        cargo: cargoClean || undefined,
        perfil: data.perfil,
        activo: data.activo,
      });
      return { ok: true };
    },
    [currentUser, state.usuarios, state.empleados, state.asignaciones, state.solicitudes, pushToast]
  );

  const toggleUsuarioActivo = useCallback(
    (usuarioId: number): ActionResult => {
      if (!currentUser || currentUser.perfil !== 'ADMINISTRADOR') {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Acceso denegado.' };
      }
      const usr = state.usuarios.find((u) => u.id === usuarioId);
      if (!usr) return { ok: false, error: 'Usuario no encontrado.' };

      if (usr.activo && usr.perfil === 'ADMINISTRADOR') {
        const adminsActivos = state.usuarios.filter(
          (u) => u.activo && u.perfil === 'ADMINISTRADOR'
        );
        if (adminsActivos.length <= 1) {
          return {
            ok: false,
            codigo: 'REGLA_NEGOCIO',
            error: 'No se puede desactivar al último Administrador activo de la plataforma.',
          };
        }
      }

      setState((prev) => ({
        ...prev,
        usuarios: prev.usuarios.map((u) =>
          u.id === usuarioId ? { ...u, activo: !u.activo } : u
        ),
      }));
      pushToast('exito', usr.activo ? 'Usuario desactivado.' : 'Usuario activado.');
      void apiClient.updateUsuarioEstado(usuarioId, !usr.activo);
      return { ok: true };
    },
    [currentUser, state.usuarios, pushToast]
  );

  const cambiarPerfilUsuario = useCallback(
    (usuarioId: number, perfil: PerfilUsuario): ActionResult => {
      if (!puedeGestionarUsuarios(currentUser)) {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Acceso denegado.' };
      }
      const usr = state.usuarios.find((u) => u.id === usuarioId);
      if (!usr) return { ok: false, error: 'Usuario no encontrado.' };

      if (usr.perfil === 'ADMINISTRADOR' && perfil !== 'ADMINISTRADOR' && usr.activo) {
        const adminsActivos = state.usuarios.filter(
          (u) => u.activo && u.perfil === 'ADMINISTRADOR'
        );
        if (adminsActivos.length <= 1) {
          return {
            ok: false,
            codigo: 'REGLA_NEGOCIO',
            error: 'No se puede degradar al último Administrador activo de la plataforma.',
          };
        }
      }

      // HU-03: Si el empleado es técnico y pasa a CLIENTE, verificar que no tenga solicitudes en Asignada o En proceso
      const empActual = state.empleados.find((e) => e.id === usr.empleadoId);
      const nuevoEsTecnico = perfil === 'EMPLEADO' || (empActual?.esTecnico && perfil === 'ADMINISTRADOR');
      if (empActual && empActual.esTecnico && !nuevoEsTecnico) {
        const solicitudesActivas = state.asignaciones
          .filter((a) => a.vigente && a.tecnicoId === empActual.id)
          .map((a) => state.solicitudes.find((s) => s.id === a.solicitudId))
          .filter((s): s is Solicitud => !!s && (s.estado === 'Asignada' || s.estado === 'En proceso'));
        if (solicitudesActivas.length > 0) {
          return {
            ok: false,
            codigo: 'REGLA_NEGOCIO',
            error: `No se puede retirar la función técnica: tiene solicitudes activas (${solicitudesActivas
              .map((s) => s.codigo)
              .join(', ')}). Reasígnelas antes de cambiar su rol.`,
          };
        }
      }

      setState((prev) => ({
        ...prev,
        usuarios: prev.usuarios.map((u) => (u.id === usuarioId ? { ...u, perfil } : u)),
        empleados: prev.empleados.map((e) =>
          e.id === usr.empleadoId
            ? { ...e, esTecnico: Boolean(nuevoEsTecnico), actualizadoEn: new Date().toISOString() }
            : e
        ),
      }));
      pushToast('exito', `Rol actualizado a ${ETIQUETA_PERFIL[perfil]}.`);
      void apiClient.updateUsuarioRol(usuarioId, perfil);
      return { ok: true };
    },
    [currentUser, state.usuarios, state.empleados, state.asignaciones, state.solicitudes, pushToast]
  );

  const restablecerPasswordUsuario = useCallback(
    (usuarioId: number): ActionResult<{ passwordTemporal: string }> => {
      if (!currentUser || currentUser.perfil !== 'ADMINISTRADOR') {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Acceso denegado.' };
      }
      const usr = state.usuarios.find((u) => u.id === usuarioId);
      if (!usr || !usr.activo) {
        return { ok: false, codigo: 'REGLA_NEGOCIO', error: 'No disponible para usuarios desactivados.' };
      }
      const passwordTemporal = `Reset${Math.floor(100000 + Math.random() * 899999)}b`;
      const passwordHasheada = hashPassword(passwordTemporal);
      setState((prev) => ({
        ...prev,
        usuarios: prev.usuarios.map((u) =>
          u.id === usuarioId
            ? {
                ...u,
                password: passwordHasheada,
                debeCambiarPassword: true,
                intentosFallidos: 0,
                bloqueadoHasta: null,
              }
            : u
        ),
      }));
      pushToast('exito', 'Contraseña temporal generada.');
      return { ok: true, data: { passwordTemporal } };
    },
    [currentUser, state.usuarios, pushToast]
  );

  const guardarRecurso: AppContextValue['guardarRecurso'] = useCallback(
    (data) => {
      if (!currentUser || currentUser.perfil !== 'ADMINISTRADOR') {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Acceso denegado.' };
      }
      const codigoClean = data.codigo.trim().toUpperCase();
      if (!codigoClean || !data.nombre.trim() || !data.ubicacion.trim() || !data.tipoRecursoId) {
        return { ok: false, codigo: 'VALIDACION', error: 'Complete todos los campos obligatorios.' };
      }
      const dup = state.recursos.find(
        (r) => r.codigo.toUpperCase() === codigoClean && r.id !== data.id
      );
      if (dup) {
        return {
          ok: false,
          codigo: 'DUPLICADO',
          campo: 'codigo',
          error: 'Ya existe un recurso con este código.',
        };
      }

      const now = new Date().toISOString();
      if (data.id) {
        let updated!: Recurso;
        setState((prev) => ({
          ...prev,
          recursos: prev.recursos.map((r) => {
            if (r.id !== data.id) return r;
            updated = {
              ...r,
              codigo: codigoClean,
              nombre: data.nombre.trim(),
              tipoRecursoId: data.tipoRecursoId,
              ubicacion: data.ubicacion.trim(),
              descripcion: data.descripcion.trim(),
              activo: data.activo,
              actualizadoEn: now,
            };
            return updated;
          }),
        }));
        pushToast('exito', 'Recurso actualizado.');
        void apiClient.updateRecurso(data.id, {
          codigo: codigoClean,
          nombre: data.nombre.trim(),
          tipoRecursoId: data.tipoRecursoId,
          ubicacion: data.ubicacion.trim(),
          descripcion: data.descripcion.trim(),
          activo: data.activo,
        });
        return { ok: true, data: updated };
      }

      const nextId = Math.max(0, ...state.recursos.map((r) => r.id)) + 1;
      const nuevo: Recurso = {
        id: nextId,
        codigo: codigoClean,
        nombre: data.nombre.trim(),
        tipoRecursoId: data.tipoRecursoId,
        ubicacion: data.ubicacion.trim(),
        descripcion: data.descripcion.trim(),
        activo: data.activo,
        creadoEn: now,
        actualizadoEn: now,
      };
      setState((prev) => ({ ...prev, recursos: [...prev.recursos, nuevo] }));
      pushToast('exito', 'Recurso registrado.');
      void apiClient.createRecurso({
        codigo: nuevo.codigo,
        nombre: nuevo.nombre,
        tipoRecursoId: nuevo.tipoRecursoId,
        ubicacion: nuevo.ubicacion,
        descripcion: nuevo.descripcion,
      });
      return { ok: true, data: nuevo };
    },
    [currentUser, state.recursos, pushToast]
  );

  const toggleRecursoActivo = useCallback(
    (recursoId: number): ActionResult => {
      if (!currentUser || currentUser.perfil !== 'ADMINISTRADOR') {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Acceso denegado.' };
      }
      const rec = state.recursos.find((r) => r.id === recursoId);
      if (!rec) return { ok: false, error: 'Recurso no encontrado.' };
      setState((prev) => ({
        ...prev,
        recursos: prev.recursos.map((r) =>
          r.id === recursoId
            ? { ...r, activo: !r.activo, actualizadoEn: new Date().toISOString() }
            : r
        ),
      }));
      pushToast('exito', rec.activo ? 'Recurso desactivado.' : 'Recurso activado.');
      void apiClient.updateRecurso(recursoId, { activo: !rec.activo });
      return { ok: true };
    },
    [currentUser, state.recursos, pushToast]
  );

  const eliminarRecurso = useCallback(
    (recursoId: number): ActionResult => {
      if (!currentUser || currentUser.perfil !== 'ADMINISTRADOR') {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Acceso denegado.' };
      }
      const rec = state.recursos.find((r) => r.id === recursoId);
      if (!rec) return { ok: false, error: 'Recurso no encontrado.' };

      const tieneSolicitudes = state.solicitudes.some((s) => s.recursoId === recursoId);
      if (tieneSolicitudes) {
        return {
          ok: false,
          codigo: 'REGLA_NEGOCIO',
          error:
            'No se puede eliminar físicamente un recurso que ya posee historial de solicitudes vinculadas. Utilice la inactivación lógica para resguardar la integridad histórica.',
        };
      }

      setState((prev) => ({
        ...prev,
        recursos: prev.recursos.filter((r) => r.id !== recursoId),
      }));
      pushToast('exito', 'Recurso eliminado.');
      void apiClient.deleteRecurso(recursoId);
      return { ok: true };
    },
    [currentUser, state.recursos, state.solicitudes, pushToast]
  );

  const crearCategoria = useCallback(
    (nombre: string): ActionResult<Categoria> => {
      if (!currentUser || currentUser.perfil !== 'ADMINISTRADOR') {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Acceso denegado.' };
      }
      const clean = nombre.trim();
      if (!clean) return { ok: false, codigo: 'VALIDACION', error: 'Ingrese el nombre de la categoría.' };
      if (state.categorias.some((c) => c.nombre.toLowerCase() === clean.toLowerCase())) {
        return { ok: false, codigo: 'DUPLICADO', error: 'Ya existe una categoría con ese nombre.' };
      }
      const nextId = Math.max(0, ...state.categorias.map((c) => c.id)) + 1;
      const nueva: Categoria = { id: nextId, nombre: clean, activa: true };
      setState((prev) => ({ ...prev, categorias: [...prev.categorias, nueva] }));
      pushToast('exito', `Categoría "${clean}" agregada.`);
      return { ok: true, data: nueva };
    },
    [currentUser, state.categorias, pushToast]
  );

  const renombrarCategoria = useCallback(
    (id: number, nombre: string): ActionResult => {
      if (!currentUser || currentUser.perfil !== 'ADMINISTRADOR') {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Acceso denegado.' };
      }
      const clean = nombre.trim();
      if (!clean) return { ok: false, codigo: 'VALIDACION', error: 'El nombre no puede estar vacío.' };
      if (state.categorias.some((c) => c.nombre.toLowerCase() === clean.toLowerCase() && c.id !== id)) {
        return { ok: false, codigo: 'DUPLICADO', error: 'Ya existe otra categoría con ese nombre.' };
      }
      setState((prev) => ({
        ...prev,
        categorias: prev.categorias.map((c) => (c.id === id ? { ...c, nombre: clean } : c)),
      }));
      pushToast('exito', 'Categoría actualizada.');
      return { ok: true };
    },
    [currentUser, state.categorias, pushToast]
  );

  const toggleCategoriaActiva = useCallback(
    (id: number): ActionResult => {
      if (!currentUser || currentUser.perfil !== 'ADMINISTRADOR') {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Acceso denegado.' };
      }
      const cat = state.categorias.find((c) => c.id === id);
      if (!cat) return { ok: false, error: 'Categoría no encontrada.' };
      setState((prev) => ({
        ...prev,
        categorias: prev.categorias.map((c) => (c.id === id ? { ...c, activa: !c.activa } : c)),
      }));
      pushToast('exito', cat.activa ? 'Categoría desactivada.' : 'Categoría activada.');
      return { ok: true };
    },
    [currentUser, state.categorias, pushToast]
  );

  const crearSolicitud: AppContextValue['crearSolicitud'] = useCallback(
    (input) => {
      if (!currentUser || !currentEmpleado || !puedeCrearSolicitud(currentUser)) {
        return {
          ok: false,
          codigo: 'ACCESO_DENEGADO',
          error: 'Su rol no tiene permiso para crear solicitudes de mantenimiento.',
        };
      }

      // Idempotency token check (RC-02)
      const cached = submissionCacheRef.current.get(input.submissionToken);
      if (cached) {
        return { ok: true, data: cached };
      }

      const recurso = state.recursos.find((r) => r.id === input.recursoId);
      if (!recurso || !recurso.activo) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'recursoId',
          error: 'El recurso seleccionado ya no está disponible.',
        };
      }

      const desc = input.descripcion.trim();
      if (desc.length < 20 || desc.length > 2000) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'descripcion',
          error: 'Debe tener entre 20 y 2 000 caracteres.',
        };
      }

      let solicitanteId = currentEmpleado.id;
      let motivoInicial: string | null = null;
      if (currentUser.perfil === 'ADMINISTRADOR') {
        if (!input.solicitanteId) {
          return {
            ok: false,
            codigo: 'VALIDACION',
            campo: 'solicitanteId',
            error: 'Seleccione el empleado solicitante.',
          };
        }
        const solEmp = state.empleados.find((e) => e.id === input.solicitanteId && e.activo);
        if (!solEmp) {
          return {
            ok: false,
            codigo: 'VALIDACION',
            campo: 'solicitanteId',
            error: 'El empleado solicitante debe estar activo.',
          };
        }
        solicitanteId = solEmp.id;
        if (solEmp.id !== currentEmpleado.id) {
          motivoInicial = `Registrada por ${currentEmpleado.nombres} ${currentEmpleado.apellidos} a nombre de ${solEmp.nombres} ${solEmp.apellidos}`;
        }
      }

      const now = new Date().toISOString();
      const nextSolId = Math.max(0, ...state.solicitudes.map((s) => s.id)) + 1;
      const nuevaSolicitud: Solicitud = {
        id: nextSolId,
        codigo: generarCodigoSolicitud(nextSolId),
        solicitanteId,
        registradaPorUsuarioId: currentUser.id,
        recursoId: recurso.id,
        descripcion: desc,
        estado: 'Pendiente',
        categoriaId: null,
        prioridadId: null,
        motivoCierre: null,
        creadaEn: now,
        actualizadaEn: now,
        cerradaEn: null,
        version: 1,
      };

      for (const arc of input.archivos) {
        if (arc.dataUrl && arc.dataUrl.startsWith('data:') && arc.dataUrl.includes(';base64,')) {
          const checkMagic = verificarFirmaBinariaEvidencia(arc.dataUrl, arc.nombreOriginal);
          if (!checkMagic.ok) {
            return {
              ok: false,
              codigo: 'VALIDACION',
              error: checkMagic.error,
            };
          }
        }
      }

      const nextEvBase = Math.max(0, ...state.evidencias.map((e) => e.id));
      const nuevasEvidencias: Evidencia[] = input.archivos.map((arc, idx) => ({
        id: nextEvBase + idx + 1,
        solicitudId: nextSolId,
        tipo: arc.tipo,
        nombreOriginal: arc.nombreOriginal,
        nombreAlmacenado: `ev-${nextSolId}-${Date.now()}-${idx}`,
        tipoMime: arc.tipoMime,
        tamanoBytes: arc.tamanoBytes,
        hashSha256: calcularHashSha256(arc.dataUrl || `${arc.nombreOriginal}-${arc.tamanoBytes}`),
        subidaPorUsuarioId: currentUser.id,
        subidaEn: now,
        dataUrl: arc.dataUrl,
      }));

      const nextHistId = Math.max(0, ...state.historial.map((h) => h.id)) + 1;
      const nuevoHistorial: HistorialEstado = {
        id: nextHistId,
        solicitudId: nextSolId,
        estadoAnterior: null,
        estadoNuevo: 'Pendiente',
        usuarioId: currentUser.id,
        cambiadoEn: now,
        motivo: motivoInicial,
      };

      const nextIaId = Math.max(0, ...state.analisisIa.map((a) => a.id)) + 1;
      const nuevoAnalisis: AnalisisIa | null = state.iaHabilitada
        ? {
            id: nextIaId,
            solicitudId: nextSolId,
            version: 1,
            estadoAnalisis: 'EN_COLA',
            tipoDano: null,
            descripcionObservada: null,
            categoriaSugeridaId: null,
            prioridadSugeridaId: null,
            modelo: null,
            solicitadoPorUsuarioId: currentUser.id,
            creadoEn: now,
            completadoEn: null,
            errorDetalle: null,
            decisionRevision: 'PENDIENTE',
            revisadoPorUsuarioId: null,
            revisadoEn: null,
          }
        : null;

      submissionCacheRef.current.set(input.submissionToken, nuevaSolicitud);

      setState((prev) => ({
        ...prev,
        solicitudes: [nuevaSolicitud, ...prev.solicitudes],
        evidencias: [...prev.evidencias, ...nuevasEvidencias],
        historial: [...prev.historial, nuevoHistorial],
        analisisIa: nuevoAnalisis ? [...prev.analisisIa, nuevoAnalisis] : prev.analisisIa,
      }));

      pushToast('exito', `Solicitud ${nuevaSolicitud.codigo} registrada.`);
      void apiClient
        .createSolicitud({
          recursoId: nuevaSolicitud.recursoId,
          descripcion: nuevaSolicitud.descripcion,
          solicitanteId: nuevaSolicitud.solicitanteId,
          categoriaId: nuevaSolicitud.categoriaId,
          prioridadId: nuevaSolicitud.prioridadId,
        })
        .then(async (res) => {
          const targetId = res.ok && res.data?.id ? res.data.id : nuevaSolicitud.id;
          for (const arc of input.archivos) {
            await apiClient.uploadEvidencia(targetId, {
              tipo: arc.tipo,
              nombreOriginal: arc.nombreOriginal,
              tipoMime: arc.tipoMime,
              tamanoBytes: arc.tamanoBytes,
              dataUrl: arc.dataUrl,
            });
          }
        });
      return { ok: true, data: nuevaSolicitud };
    },
    [
      currentUser,
      currentEmpleado,
      state.recursos,
      state.empleados,
      state.solicitudes,
      state.evidencias,
      state.historial,
      state.analisisIa,
      state.iaHabilitada,
      pushToast,
    ]
  );

  const agregarEvidencias: AppContextValue['agregarEvidencias'] = useCallback(
    (solicitudId, archivos) => {
      if (!currentUser || !currentEmpleado) {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Sesión no válida.' };
      }
      const sol = state.solicitudes.find((s) => s.id === solicitudId);
      if (!sol) return { ok: false, error: 'Solicitud no encontrada.' };
      const asigVigente = state.asignaciones.find(
        (a) => a.solicitudId === solicitudId && a.vigente
      );
      if (!puedeAdjuntarEvidencia(currentUser, currentEmpleado, sol, asigVigente)) {
        return {
          ok: false,
          codigo: 'ACCESO_DENEGADO',
          error: 'No tiene permiso para adjuntar evidencias en el estado actual.',
        };
      }

      const existentes = state.evidencias.filter((e) => e.solicitudId === solicitudId);
      const fotosActuales = existentes.filter((e) => e.tipo === 'FOTOGRAFIA').length;
      const pdfsActuales = existentes.filter((e) => e.tipo === 'PDF').length;
      const nuevasFotos = archivos.filter((a) => a.tipo === 'FOTOGRAFIA').length;
      const nuevosPdfs = archivos.filter((a) => a.tipo === 'PDF').length;

      if (fotosActuales + nuevasFotos > 5) {
        return { ok: false, codigo: 'VALIDACION', error: 'Máximo 5 fotografías por solicitud.' };
      }
      if (pdfsActuales + nuevosPdfs > 2) {
        return { ok: false, codigo: 'VALIDACION', error: 'Máximo 2 documentos PDF por solicitud.' };
      }

      for (const arc of archivos) {
        if (arc.dataUrl && arc.dataUrl.startsWith('data:') && arc.dataUrl.includes(';base64,')) {
          const checkMagic = verificarFirmaBinariaEvidencia(arc.dataUrl, arc.nombreOriginal);
          if (!checkMagic.ok) {
            return {
              ok: false,
              codigo: 'VALIDACION',
              error: checkMagic.error,
            };
          }
        }
      }

      const now = new Date().toISOString();
      const baseId = Math.max(0, ...state.evidencias.map((e) => e.id));
      const nuevas: Evidencia[] = archivos.map((arc, idx) => ({
        id: baseId + idx + 1,
        solicitudId,
        tipo: arc.tipo,
        nombreOriginal: arc.nombreOriginal,
        nombreAlmacenado: `ev-${solicitudId}-${Date.now()}-${idx}`,
        tipoMime: arc.tipoMime,
        tamanoBytes: arc.tamanoBytes,
        hashSha256: calcularHashSha256(arc.dataUrl || `${arc.nombreOriginal}-${arc.tamanoBytes}`),
        subidaPorUsuarioId: currentUser.id,
        subidaEn: now,
        dataUrl: arc.dataUrl,
      }));

      setState((prev) => ({
        ...prev,
        evidencias: [...prev.evidencias, ...nuevas],
      }));
      pushToast('exito', `${nuevas.length} evidencia(s) adjuntada(s).`);
      for (const arc of archivos) {
        void apiClient.uploadEvidencia(solicitudId, {
          tipo: arc.tipo,
          nombreOriginal: arc.nombreOriginal,
          tipoMime: arc.tipoMime,
          tamanoBytes: arc.tamanoBytes,
          dataUrl: arc.dataUrl,
        });
      }
      return { ok: true };
    },
    [currentUser, currentEmpleado, state.solicitudes, state.asignaciones, state.evidencias, pushToast]
  );

  const registrarTrabajoRealizado = useCallback(
    (solicitudId: number, trabajoRealizado: string, expectedVersion: number): ActionResult => {
      if (!currentUser || !currentEmpleado) {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Sesión no válida.' };
      }
      const sol = state.solicitudes.find((s) => s.id === solicitudId);
      if (!sol) return { ok: false, error: 'Solicitud no encontrada.' };

      if (sol.version !== expectedVersion) {
        return {
          ok: false,
          codigo: 'CONFLICTO_VERSION',
          error: 'La solicitud cambió mientras la editaba.',
        };
      }

      const asigVigente = state.asignaciones.find(
        (a) => a.solicitudId === solicitudId && a.vigente
      );
      if (!puedeRegistrarTrabajo(currentUser, currentEmpleado, sol, asigVigente)) {
        return {
          ok: false,
          codigo: 'ACCESO_DENEGADO',
          error: 'No tiene permiso para registrar trabajo realizado en esta solicitud.',
        };
      }

      const textoClean = trabajoRealizado.trim();
      if (textoClean.length < 10) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'trabajoRealizado',
          error: 'Detalle el trabajo realizado (mínimo 10 caracteres).',
        };
      }
      if (textoClean.length > 1000) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'trabajoRealizado',
          error: 'El registro de trabajo no puede superar los 1 000 caracteres.',
        };
      }

      const now = new Date().toISOString();
      const nextHistId = Math.max(0, ...state.historial.map((h) => h.id)) + 1;
      const hist: HistorialEstado = {
        id: nextHistId,
        solicitudId,
        estadoAnterior: sol.estado,
        estadoNuevo: sol.estado,
        usuarioId: currentUser.id,
        cambiadoEn: now,
        motivo: `Trabajo registrado: ${textoClean}`,
      };

      setState((prev) => ({
        ...prev,
        solicitudes: prev.solicitudes.map((s) =>
          s.id === solicitudId
            ? {
                ...s,
                trabajoRealizado: textoClean,
                trabajoActualizadoEn: now,
                actualizadaEn: now,
                version: s.version + 1,
              }
            : s
        ),
        historial: [...prev.historial, hist],
      }));

      pushToast('exito', 'Trabajo realizado registrado correctamente.');
      void apiClient.registerTrabajo(solicitudId, textoClean);
      return { ok: true };
    },
    [currentUser, currentEmpleado, state.solicitudes, state.asignaciones, state.historial, pushToast]
  );

  const asignarTecnico = useCallback(
    (solicitudId: number, tecnicoId: number, expectedVersion: number): ActionResult => {
      if (!currentUser || currentUser.perfil !== 'ADMINISTRADOR') {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Solo el Administrador puede asignar técnicos.' };
      }
      const sol = state.solicitudes.find((s) => s.id === solicitudId);
      if (!sol) return { ok: false, error: 'Solicitud no encontrada.' };
      if (sol.version !== expectedVersion) {
        return {
          ok: false,
          codigo: 'CONFLICTO_VERSION',
          error: 'La solicitud cambió mientras la editaba.',
        };
      }
      if (!puedeAsignarTecnico(currentUser, sol)) {
        return {
          ok: false,
          codigo: 'TRANSICION_INVALIDA',
          error: 'No se puede asignar técnico en el estado actual.',
        };
      }

      const tecnico = state.empleados.find((e) => e.id === tecnicoId && e.activo && e.esTecnico);
      if (!tecnico) {
        return { ok: false, codigo: 'VALIDACION', error: 'El técnico seleccionado no es válido o está inactivo.' };
      }

      const now = new Date().toISOString();
      const asignacionPrevia = state.asignaciones.find(
        (a) => a.solicitudId === solicitudId && a.vigente
      );
      const nextAsigId = Math.max(0, ...state.asignaciones.map((a) => a.id)) + 1;
      const nuevaAsig: Asignacion = {
        id: nextAsigId,
        solicitudId,
        tecnicoId: tecnico.id,
        asignadaPorUsuarioId: currentUser.id,
        asignadaEn: now,
        vigente: true,
        finalizadaEn: null,
        motivoFin: null,
      };

      const estadoAnterior = sol.estado;
      const nextHistId = Math.max(0, ...state.historial.map((h) => h.id)) + 1;
      const hist: HistorialEstado = {
        id: nextHistId,
        solicitudId,
        estadoAnterior,
        estadoNuevo: 'Asignada',
        usuarioId: currentUser.id,
        cambiadoEn: now,
        motivo: asignacionPrevia
          ? `Reasignado a ${tecnico.nombres} ${tecnico.apellidos}`
          : `Asignado a ${tecnico.nombres} ${tecnico.apellidos}`,
      };

      setState((prev) => ({
        ...prev,
        solicitudes: prev.solicitudes.map((s) =>
          s.id === solicitudId
            ? { ...s, estado: 'Asignada', actualizadaEn: now, version: s.version + 1 }
            : s
        ),
        asignaciones: [
          ...prev.asignaciones.map((a) =>
            a.solicitudId === solicitudId && a.vigente
              ? { ...a, vigente: false, finalizadaEn: now, motivoFin: 'Reasignación por Administrador' }
              : a
          ),
          nuevaAsig,
        ],
        historial: [...prev.historial, hist],
      }));

      pushToast('exito', `Técnico ${tecnico.nombres} ${tecnico.apellidos} asignado.`);
      void apiClient.assignTecnico(solicitudId, { tecnicoId });
      return { ok: true };
    },
    [currentUser, state.solicitudes, state.empleados, state.asignaciones, state.historial, pushToast]
  );

  const cambiarEstadoSolicitud = useCallback(
    (
      solicitudId: number,
      destino: EstadoNombre,
      motivo: string,
      expectedVersion: number
    ): ActionResult => {
      if (!currentUser || !currentEmpleado) {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Sesión no válida.' };
      }
      const sol = state.solicitudes.find((s) => s.id === solicitudId);
      if (!sol) return { ok: false, error: 'Solicitud no encontrada.' };

      if (sol.version !== expectedVersion) {
        return {
          ok: false,
          codigo: 'CONFLICTO_VERSION',
          error: 'La solicitud cambió mientras la editaba.',
        };
      }

      const asigVigente = state.asignaciones.find((a) => a.solicitudId === solicitudId && a.vigente);
      const permitidas = obtenerTransicionesPermitidas(currentUser, currentEmpleado, sol, asigVigente);
      const trans = permitidas.find((t) => t.destino === destino);
      if (!trans) {
        return {
          ok: false,
          codigo: 'TRANSICION_INVALIDA',
          error: 'Transición de estado no permitida para su perfil o estado actual.',
        };
      }

      const motivoClean = motivo.trim();
      if (trans.requiereMotivo && motivoClean.length < 10) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'motivo',
          error: 'Indique el motivo (mínimo 10 caracteres).',
        };
      }
      if (motivoClean.length > 500) {
        return {
          ok: false,
          codigo: 'VALIDACION',
          campo: 'motivo',
          error: 'El texto no puede superar los 500 caracteres.',
        };
      }

      const now = new Date().toISOString();
      const cierra = esEstadoFinal(destino);
      const retiraAsignacion = destino === 'Pendiente' || cierra;

      const nextHistId = Math.max(0, ...state.historial.map((h) => h.id)) + 1;
      const hist: HistorialEstado = {
        id: nextHistId,
        solicitudId,
        estadoAnterior: sol.estado,
        estadoNuevo: destino,
        usuarioId: currentUser.id,
        cambiadoEn: now,
        motivo: motivoClean || null,
      };

      setState((prev) => ({
        ...prev,
        solicitudes: prev.solicitudes.map((s) =>
          s.id === solicitudId
            ? {
                ...s,
                estado: destino,
                trabajoRealizado:
                  destino === 'Finalizada' && motivoClean
                    ? motivoClean
                    : s.trabajoRealizado ?? null,
                trabajoActualizadoEn:
                  destino === 'Finalizada' && motivoClean
                    ? now
                    : s.trabajoActualizadoEn ?? null,
                motivoCierre: cierra
                  ? motivoClean || s.trabajoRealizado || s.motivoCierre
                  : s.motivoCierre,
                actualizadaEn: now,
                cerradaEn: cierra ? now : s.cerradaEn,
                version: s.version + 1,
              }
            : s
        ),
        asignaciones: retiraAsignacion
          ? prev.asignaciones.map((a) =>
              a.solicitudId === solicitudId && a.vigente
                ? {
                    ...a,
                    vigente: false,
                    finalizadaEn: now,
                    motivoFin: motivoClean || `Estado cambiado a ${destino}`,
                  }
                : a
            )
          : prev.asignaciones,
        historial: [...prev.historial, hist],
      }));

      pushToast('exito', `Estado actualizado a ${destino}.`);
      void apiClient.updateSolicitudEstado(solicitudId, {
        nuevoEstado: destino,
        motivo: motivoClean,
        version: expectedVersion,
      });
      return { ok: true };
    },
    [currentUser, currentEmpleado, state.solicitudes, state.asignaciones, state.historial, pushToast]
  );

  const solicitarNuevoAnalisisIa = useCallback(
    (solicitudId: number): ActionResult => {
      if (!currentUser || currentUser.perfil !== 'ADMINISTRADOR') {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Solo el Administrador puede solicitar análisis de IA.' };
      }
      if (!state.iaHabilitada) {
        return {
          ok: false,
          codigo: 'REGLA_NEGOCIO',
          error: 'El análisis automático de IA se encuentra deshabilitado.',
        };
      }
      const sol = state.solicitudes.find((s) => s.id === solicitudId);
      if (!sol) return { ok: false, error: 'Solicitud no encontrada.' };

      const prevVersiones = state.analisisIa.filter((a) => a.solicitudId === solicitudId);
      const nextVersion = Math.max(0, ...prevVersiones.map((a) => a.version)) + 1;
      const nextId = Math.max(0, ...state.analisisIa.map((a) => a.id)) + 1;
      const nuevo: AnalisisIa = {
        id: nextId,
        solicitudId,
        version: nextVersion,
        estadoAnalisis: 'EN_COLA',
        tipoDano: null,
        descripcionObservada: null,
        categoriaSugeridaId: null,
        prioridadSugeridaId: null,
        modelo: null,
        solicitadoPorUsuarioId: currentUser.id,
        creadoEn: new Date().toISOString(),
        completadoEn: null,
        errorDetalle: null,
        decisionRevision: 'PENDIENTE',
        revisadoPorUsuarioId: null,
        revisadoEn: null,
      };

      setState((prev) => ({
        ...prev,
        analisisIa: [...prev.analisisIa, nuevo],
      }));
      pushToast('exito', `Análisis v${nextVersion} enviado a cola.`);

      // Solicita inferencia real a la API REST (Gemini / fallback en servidor)
      void apiClient.triggerAnalisisIa(solicitudId).then((res) => {
        if (res.ok && res.data) {
          const remote = res.data;
          setState((prev) => ({
            ...prev,
            analisisIa: prev.analisisIa.map((a) =>
              a.id === nextId
                ? {
                    ...a,
                    estadoAnalisis: remote.estadoAnalisis,
                    tipoDano: remote.tipoDano,
                    descripcionObservada: remote.descripcionObservada,
                    categoriaSugeridaId: remote.categoriaSugeridaId,
                    prioridadSugeridaId: remote.prioridadSugeridaId,
                    modelo: remote.modelo,
                    completadoEn: remote.completadoEn,
                    errorDetalle: remote.errorDetalle,
                  }
                : a
            ),
          }));
        }
      });

      return { ok: true };
    },
    [currentUser, state.iaHabilitada, state.solicitudes, state.analisisIa, pushToast]
  );

  const revisarAnalisisIa = useCallback(
    (
      solicitudId: number,
      analisisId: number,
      decision: Exclude<DecisionRevisionIa, 'PENDIENTE'>,
      categoriaId?: number | null,
      prioridadId?: number | null
    ): ActionResult => {
      if (!currentUser || currentUser.perfil !== 'ADMINISTRADOR') {
        return { ok: false, codigo: 'ACCESO_DENEGADO', error: 'Solo el Administrador puede revisar la sugerencia de IA.' };
      }
      const sol = state.solicitudes.find((s) => s.id === solicitudId);
      const analisis = state.analisisIa.find(
        (a) => a.id === analisisId && a.solicitudId === solicitudId
      );
      if (!sol || !analisis) return { ok: false, error: 'Análisis no encontrado.' };

      const latest = state.analisisIa
        .filter((a) => a.solicitudId === solicitudId)
        .sort((a, b) => b.version - a.version)[0];
      if (latest && latest.id !== analisis.id) {
        return {
          ok: false,
          codigo: 'CONFLICTO_VERSION',
          error: 'Existe una versión más reciente del análisis. Se actualizará la vista.',
        };
      }

      let catFinal: number | null = sol.categoriaId;
      let prioFinal: number | null = sol.prioridadId;

      if (decision === 'ACEPTADO') {
        catFinal = analisis.categoriaSugeridaId;
        prioFinal = analisis.prioridadSugeridaId;
      } else if (decision === 'MODIFICADO') {
        if (!categoriaId || !prioridadId) {
          return {
            ok: false,
            codigo: 'VALIDACION',
            error: 'Seleccione tanto la categoría como la prioridad finales.',
          };
        }
        catFinal = categoriaId;
        prioFinal = prioridadId;
      } else if (decision === 'DESCARTADO') {
        catFinal = null;
        prioFinal = null;
      }

      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        solicitudes: prev.solicitudes.map((s) =>
          s.id === solicitudId
            ? {
                ...s,
                categoriaId: catFinal,
                prioridadId: prioFinal,
                actualizadaEn: now,
                version: s.version + 1,
              }
            : s
        ),
        analisisIa: prev.analisisIa.map((a) =>
          a.id === analisisId
            ? {
                ...a,
                decisionRevision: decision,
                revisadoPorUsuarioId: currentUser.id,
                revisadoEn: now,
              }
            : a
        ),
      }));

      pushToast('exito', `Revisión de análisis registrada (${decision}).`);
      void apiClient.reviewAnalisisIa(solicitudId, analisisId, {
        decision,
        categoriaId: catFinal,
        prioridadId: prioFinal,
      });
      return { ok: true };
    },
    [currentUser, state.solicitudes, state.analisisIa, pushToast]
  );

  const setIaHabilitada = useCallback((habilitada: boolean) => {
    setState((prev) => ({ ...prev, iaHabilitada: habilitada }));
  }, []);

  const resetDemoData = useCallback(() => {
    apiClient.clearAuthToken();
    localStorage.removeItem(STORAGE_KEY);
    setState({
      empleados: SEED_EMPLEADOS,
      usuarios: SEED_USUARIOS,
      tiposRecurso: SEED_TIPOS_RECURSO,
      recursos: SEED_RECURSOS,
      categorias: SEED_CATEGORIAS,
      prioridades: SEED_PRIORIDADES,
      solicitudes: SEED_SOLICITUDES,
      evidencias: SEED_EVIDENCIAS,
      asignaciones: SEED_ASIGNACIONES,
      analisisIa: SEED_ANALISIS_IA,
      historial: SEED_HISTORIAL,
      session: null,
      iaHabilitada: true,
    });
    setLoginNotice('Datos iniciales restablecidos.');
    navigate('/login', { replace: true });
  }, [navigate]);

  const isAdmin = currentUser?.perfil === 'ADMINISTRADOR';
  const isTecnico = currentUser?.perfil === 'EMPLEADO';
  const isCliente = currentUser?.perfil === 'CLIENTE';

  const obtenerNombreUsuarioActuante = useCallback(
    (usuarioId: number): string => {
      const usr = state.usuarios.find((u) => u.id === usuarioId);
      if (!usr) return 'Sistema';
      const emp = state.empleados.find((e) => e.id === usr.empleadoId);
      return emp ? `${emp.nombres} ${emp.apellidos}` : `Usuario #${usuarioId}`;
    },
    [state.usuarios, state.empleados]
  );

  const empleadosVisibles = useMemo(() => {
    if (!currentUser || !currentEmpleado) return [];
    if (isAdmin) return state.empleados;
    // Clientes y Empleados no acceden al directorio administrativo de otros clientes/empleados
    return [currentEmpleado];
  }, [currentUser, currentEmpleado, isAdmin, state.empleados]);

  const usuariosVisibles = useMemo(() => {
    if (!currentUser || !isAdmin) return [];
    return state.usuarios;
  }, [currentUser, isAdmin, state.usuarios]);

  const solicitudesAccesibles = useMemo(() => {
    if (!currentUser || !currentEmpleado) return [];
    return state.solicitudes.filter((sol) => {
      const asig = state.asignaciones.find((a) => a.solicitudId === sol.id && a.vigente);
      return puedeVerSolicitud(currentUser, currentEmpleado, sol, asig);
    });
  }, [currentUser, currentEmpleado, state.solicitudes, state.asignaciones]);

  const analisisIaVisibles = useMemo(() => {
    if (!currentUser || !currentEmpleado) return [];
    if (isAdmin) return state.analisisIa;
    const idsVisibles = new Set(solicitudesAccesibles.map((s) => s.id));
    return state.analisisIa.filter((a) => idsVisibles.has(a.solicitudId));
  }, [currentUser, currentEmpleado, isAdmin, state.analisisIa, solicitudesAccesibles]);

  const value: AppContextValue = {
    pathname,
    navigate,
    currentUser,
    currentEmpleado,
    isAdmin,
    isTecnico,
    isCliente,
    loginNotice,
    clearLoginNotice: () => setLoginNotice(null),
    sessionExpiringSoon,
    extendSession,
    toasts,
    pushToast,
    dismissToast,
    theme,
    setTheme,
    toggleTheme,
    language,
    setLanguage,
    toggleLanguage,
    t,
    fontSize,
    setFontSize,
    increaseFontSize,
    decreaseFontSize,
    resetFontSize,
    uiPreferences,
    updateUiPreferences,
    empleados: empleadosVisibles,
    usuarios: usuariosVisibles,
    tiposRecurso: state.tiposRecurso,
    recursos: state.recursos,
    categorias: state.categorias,
    prioridades: state.prioridades,
    solicitudes: solicitudesAccesibles,
    evidencias: state.evidencias,
    asignaciones: state.asignaciones,
    analisisIa: analisisIaVisibles,
    historial: state.historial,
    iaHabilitada: state.iaHabilitada,
    setIaHabilitada,
    filtrosSolicitudes,
    setFiltrosSolicitudes,
    login,
    registrarCuenta,
    logout,
    cambiarPasswordInicial,
    solicitarCodigoRecuperacion,
    verificarCodigoRecuperacion,
    restablecerPasswordPorCorreo,
    guardarEmpleado,
    toggleTecnicoEmpleado,
    crearUsuario,
    editarUsuario,
    toggleUsuarioActivo,
    cambiarPerfilUsuario,
    restablecerPasswordUsuario,
    guardarRecurso,
    toggleRecursoActivo,
    eliminarRecurso,
    crearCategoria,
    renombrarCategoria,
    toggleCategoriaActiva,
    obtenerNombreUsuarioActuante,
    crearSolicitud,
    agregarEvidencias,
    asignarTecnico,
    registrarTrabajoRealizado,
    cambiarEstadoSolicitud,
    solicitarNuevoAnalisisIa,
    revisarAnalisisIa,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp debe utilizarse dentro de AppProvider');
  }
  return ctx;
}

export function useSolicitudesVisibles() {
  const { solicitudes, currentUser, currentEmpleado, asignaciones } = useApp();
  return useMemo(() => {
    if (!currentUser || !currentEmpleado) return [];
    return solicitudes.filter((sol) => {
      const asig = asignaciones.find((a) => a.solicitudId === sol.id && a.vigente);
      return puedeVerSolicitud(currentUser, currentEmpleado, sol, asig);
    });
  }, [solicitudes, currentUser, currentEmpleado, asignaciones]);
}
