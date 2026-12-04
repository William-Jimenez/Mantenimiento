/**
 * Utilidades de sanitización y defensa contra XSS e inyección de código
 * compartidas entre el frontend (validación previa) y el backend Express.
 */

const CONTROL_CHARS_SINGLE_LINE = /[\u0000-\u001F\u007F-\u009F]/g;
const CONTROL_CHARS_MULTILINE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;

const DANGEROUS_PATTERNS: RegExp[] = [
  /<\s*script\b/i,
  /<\s*\/\s*script\s*>/i,
  /<\s*iframe\b/i,
  /<\s*object\b/i,
  /<\s*embed\b/i,
  /<\s*svg\b[^>]*on\w+\s*=/i,
  /\bjavascript\s*:/i,
  /\bvbscript\s*:/i,
  /\bdata\s*:\s*text\/html/i,
  /\bon(?:load|error|click|mouseover|focus|mouseenter|submit|input)\s*=/i,
];

export function containsXssOrInjectionPattern(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  return DANGEROUS_PATTERNS.some((pattern) => pattern.test(value));
}

export interface SanitizeOptions {
  maxLength?: number;
  preserveNewlines?: boolean;
}

/**
 * Sanitiza texto plano ingresado por usuarios eliminando etiquetas HTML,
 * caracteres de control peligrosos y esquemas ejecutables.
 */
export function sanitizePlainText(value: unknown, options: SanitizeOptions = {}): string {
  if (typeof value !== 'string') return '';

  const { maxLength = 2000, preserveNewlines = false } = options;

  let cleaned = value
    .replace(/<\s*script\b[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
    .replace(/<\s*style\b[^>]*>[\s\S]*?<\s*\/\s*style\s*>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\b(?:javascript|vbscript)\s*:/gi, '')
    .replace(/\bdata\s*:\s*text\/html/gi, '')
    .replace(/\bon[a-z]{2,18}\s*=/gi, '');

  cleaned = preserveNewlines
    ? cleaned.replace(CONTROL_CHARS_MULTILINE, '')
    : cleaned.replace(CONTROL_CHARS_SINGLE_LINE, ' ');

  cleaned = cleaned.replace(/[<>]/g, '').trim();

  if (maxLength > 0 && cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength);
  }

  return cleaned;
}

/**
 * Verifica si un campo trampa anti-spam (honeypot) fue rellenado por un bot.
 */
export function isHoneypotTriggered(payload: Record<string, unknown> | undefined | null): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const candidates = [payload.website, payload.honeypot, payload._hp];
  return candidates.some((val) => typeof val === 'string' && val.trim().length > 0);
}
