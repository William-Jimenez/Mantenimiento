/**
 * Bloqueo de scroll con conteo de referencias para modales simples y anidados.
 * Bloquea tanto <html> como <body> para evitar que la página de fondo se desplace
 * con rueda del ratón, trackpad o gestos táctiles mientras un diálogo está abierto.
 */

let activeScrollLocks = 0;
let prevHtmlOverflow = '';
let prevBodyOverflow = '';
let prevHtmlOverscroll = '';
let prevBodyOverscroll = '';

export function lockPageScroll(): void {
  if (typeof document === 'undefined') return;
  if (activeScrollLocks === 0) {
    const html = document.documentElement;
    const body = document.body;
    prevHtmlOverflow = html.style.overflow;
    prevBodyOverflow = body.style.overflow;
    prevHtmlOverscroll = html.style.overscrollBehavior;
    prevBodyOverscroll = body.style.overscrollBehavior;

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    body.style.overscrollBehavior = 'none';
  }
  activeScrollLocks += 1;
}

export function unlockPageScroll(): void {
  if (typeof document === 'undefined') return;
  activeScrollLocks = Math.max(0, activeScrollLocks - 1);
  if (activeScrollLocks === 0) {
    const html = document.documentElement;
    const body = document.body;
    html.style.overflow = prevHtmlOverflow;
    body.style.overflow = prevBodyOverflow;
    html.style.overscrollBehavior = prevHtmlOverscroll;
    body.style.overscrollBehavior = prevBodyOverscroll;
  }
}
