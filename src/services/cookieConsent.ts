export type CookieCategory = 'necessary' | 'analytics' | 'functional' | 'marketing';

export interface CookiePreferences {
  necessary: true;
  analytics: boolean;
  functional: boolean;
  marketing: boolean;
  updatedAt: string;
  version: string;
}

export interface ThirdPartyScriptDefinition {
  id: string;
  category: Exclude<CookieCategory, 'necessary'>;
  src: string;
  async?: boolean;
  defer?: boolean;
}

export const COOKIE_CONSENT_STORAGE_KEY = 'plataforma_mantenimiento_cookie_consent';
export const COOKIE_CONSENT_TECH_COOKIE = 'pm_cookie_consent';
export const COOKIE_CONSENT_VERSION = '2026-12-01';
export const OPEN_COOKIE_PREFERENCES_EVENT = 'open-cookie-preferences';
export const COOKIE_CONSENT_UPDATED_EVENT = 'cookie-consent-updated';

export const DEFAULT_REJECTED_PREFERENCES: Omit<CookiePreferences, 'updatedAt'> = {
  necessary: true,
  analytics: false,
  functional: false,
  marketing: false,
  version: COOKIE_CONSENT_VERSION,
};

/**
 * Registro centralizado de scripts de terceros bloqueados por defecto (RGPD / Ley 1581).
 * Ningún script externo se inyecta ni ejecuta hasta obtener consentimiento explícito.
 */
const deferredScriptsRegistry: ThirdPartyScriptDefinition[] = [];

export function registerThirdPartyScript(script: ThirdPartyScriptDefinition): void {
  if (!deferredScriptsRegistry.some((s) => s.id === script.id)) {
    deferredScriptsRegistry.push(script);
  }
}

export function buildCookiePreferences(
  selection: Partial<Pick<CookiePreferences, 'analytics' | 'functional' | 'marketing'>>
): CookiePreferences {
  return {
    necessary: true,
    analytics: Boolean(selection.analytics),
    functional: Boolean(selection.functional),
    marketing: Boolean(selection.marketing),
    updatedAt: new Date().toISOString(),
    version: COOKIE_CONSENT_VERSION,
  };
}

function readTechCookieValue(cookieHeader?: string): string | null {
  const source =
    typeof cookieHeader === 'string'
      ? cookieHeader
      : typeof document !== 'undefined'
      ? document.cookie
      : '';
  if (!source) return null;

  const prefix = `${COOKIE_CONSENT_TECH_COOKIE}=`;
  const parts = source.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

export function parseStoredCookiePreferences(raw: string | null): CookiePreferences | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CookiePreferences>;
    if (
      parsed &&
      typeof parsed.analytics === 'boolean' &&
      typeof parsed.functional === 'boolean' &&
      typeof parsed.marketing === 'boolean' &&
      typeof parsed.updatedAt === 'string'
    ) {
      return {
        necessary: true,
        analytics: parsed.analytics,
        functional: parsed.functional,
        marketing: parsed.marketing,
        updatedAt: parsed.updatedAt,
        version: typeof parsed.version === 'string' ? parsed.version : COOKIE_CONSENT_VERSION,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function getSavedCookiePreferences(): CookiePreferences | null {
  if (typeof window !== 'undefined') {
    try {
      const fromStorage = parseStoredCookiePreferences(
        window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY)
      );
      if (fromStorage) return fromStorage;
    } catch {
      // Fallback a cookie técnica si localStorage está restringido
    }
  }
  return parseStoredCookiePreferences(readTechCookieValue());
}

export function saveCookiePreferences(prefs: CookiePreferences): void {
  const serialized = JSON.stringify(prefs);

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, serialized);
    } catch {
      // Ignorar errores de cuota/modo privado
    }
  }

  if (typeof document !== 'undefined') {
    // Cookie técnica de registro de consentimiento (180 días, SameSite=Lax)
    const maxAgeSeconds = 60 * 60 * 24 * 180;
    const secureFlag =
      typeof window !== 'undefined' && window.location?.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${COOKIE_CONSENT_TECH_COOKIE}=${encodeURIComponent(
      serialized
    )}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax${secureFlag}`;
  }

  syncThirdPartyScripts(prefs);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_UPDATED_EVENT, { detail: prefs }));
  }
}

export function isCategoryConsented(
  category: CookieCategory,
  prefs: CookiePreferences | null = getSavedCookiePreferences()
): boolean {
  if (category === 'necessary') return true;
  if (!prefs) return false;
  return Boolean(prefs[category]);
}

/**
 * Bloqueo previo (opt-in estricto):
 * - Activa etiquetas declaradas en DOM con `type="text/plain"` y `data-cookie-category` solo si tienen permiso.
 * - Carga scripts registrados mediante `registerThirdPartyScript` únicamente cuando la categoría fue aceptada.
 * - Si el usuario revoca una categoría, remueve los scripts previamente inyectados de esa categoría.
 */
export function syncThirdPartyScripts(prefs: CookiePreferences | null): void {
  if (typeof document === 'undefined') return;

  const allowed = (cat: Exclude<CookieCategory, 'necessary'>) => Boolean(prefs && prefs[cat]);

  // 1. Remover scripts inyectados cuya categoría haya sido revocada
  const injectedNodes = document.querySelectorAll<HTMLScriptElement>('script[data-cookie-injected="true"]');
  injectedNodes.forEach((node) => {
    const cat = node.getAttribute('data-cookie-category') as Exclude<CookieCategory, 'necessary'> | null;
    if (!cat || !allowed(cat)) {
      node.remove();
    }
  });

  // 2. Activar placeholders declarativos (<script type="text/plain" data-cookie-category="analytics" data-src="...">)
  const placeholders = document.querySelectorAll<HTMLScriptElement>(
    'script[type="text/plain"][data-cookie-category]'
  );
  placeholders.forEach((placeholder) => {
    const cat = placeholder.getAttribute('data-cookie-category') as Exclude<
      CookieCategory,
      'necessary'
    > | null;
    if (!cat || !allowed(cat)) return;
    if (placeholder.getAttribute('data-cookie-loaded') === 'true') return;

    const src = placeholder.getAttribute('data-src');
    const activeScript = document.createElement('script');
    activeScript.setAttribute('data-cookie-injected', 'true');
    activeScript.setAttribute('data-cookie-category', cat);
    if (src) {
      activeScript.src = src;
      activeScript.async = true;
    } else if (placeholder.textContent) {
      activeScript.text = placeholder.textContent;
    }
    placeholder.setAttribute('data-cookie-loaded', 'true');
    document.head.appendChild(activeScript);
  });

  // 3. Cargar scripts registrados programáticamente si cuentan con consentimiento
  for (const scriptDef of deferredScriptsRegistry) {
    if (!allowed(scriptDef.category)) continue;
    const existing = document.querySelector<HTMLScriptElement>(
      `script[data-cookie-script-id="${scriptDef.id}"]`
    );
    if (existing) continue;

    const el = document.createElement('script');
    el.src = scriptDef.src;
    el.async = scriptDef.async ?? true;
    el.defer = scriptDef.defer ?? false;
    el.setAttribute('data-cookie-injected', 'true');
    el.setAttribute('data-cookie-category', scriptDef.category);
    el.setAttribute('data-cookie-script-id', scriptDef.id);
    document.head.appendChild(el);
  }
}

export function openCookiePreferencesModal(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_COOKIE_PREFERENCES_EVENT));
  }
}
