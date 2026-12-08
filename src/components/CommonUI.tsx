import React, { useEffect, useId, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { EstadoNombre, PrioridadNombre } from '../types/domain';
import { lockPageScroll, unlockPageScroll } from '../services/scrollLock';
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Minus,
  MinusCircle,
  SlidersHorizontal,
  UserCheck,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';

/* ==========================================================================
   MERCURY BUTTON PRIMITIVES
   Pill radii (32px / 40px), zero drop shadows, calibrated intermediate weights
   ========================================================================== */

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
}

export function PrimaryButton({
  children,
  className = '',
  disabled,
  loading = false,
  type = 'button',
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] active:bg-[var(--brand-primary-active)] hover:-translate-y-[0.5px] active:scale-[0.97] text-white rounded-[32px] px-6 py-2.5 min-h-[44px] text-[15px] font-[480] tracking-[0.005em] whitespace-nowrap shrink-0 transition-[background-color,opacity,transform] duration-150 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] focus-visible:outline-offset-2 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:active:scale-100 ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function OutlineButton({
  children,
  className = '',
  disabled,
  loading = false,
  type = 'button',
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 bg-transparent hover:bg-[var(--bg-subtle)] hover:-translate-y-[0.5px] active:scale-[0.97] text-[var(--text-primary)] border border-[var(--outline-btn-border)] rounded-[40px] px-5 py-2.5 min-h-[44px] text-[15px] font-[400] tracking-[0.005em] whitespace-nowrap shrink-0 transition-[background-color,border-color,opacity,transform] duration-150 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] focus-visible:outline-offset-2 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:active:scale-100 ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function DangerButton({
  children,
  className = '',
  disabled,
  loading = false,
  type = 'button',
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 bg-[var(--status-danger)] hover:bg-[var(--status-danger-hover)] hover:-translate-y-[0.5px] active:scale-[0.97] text-white rounded-[32px] px-6 py-2.5 min-h-[44px] text-[15px] font-[480] tracking-[0.005em] whitespace-nowrap shrink-0 transition-[background-color,opacity,transform] duration-150 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--status-danger-text)] focus-visible:outline-offset-2 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:active:scale-100 ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function GhostButton({
  children,
  className = '',
  type = 'button',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[40px] text-[14px] font-[420] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] active:scale-[0.97] whitespace-nowrap shrink-0 transition-[background-color,color,transform] duration-150 ease-out cursor-pointer min-h-[40px] focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] focus-visible:outline-offset-2 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:active:scale-100 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/* ==========================================================================
   RESTRAINED STATUS & PRIORITY INDICATORS
   Pill tags (40px radius), subtle desaturated tones + distinct icons
   ========================================================================== */

export function EstadoLabel({ estado }: { estado: EstadoNombre }) {
  const styles: Record<
    EstadoNombre,
    { bg: string; border: string; text: string; Icon: React.ComponentType<{ className?: string }> }
  > = {
    Pendiente: {
      bg: 'bg-[var(--status-warning-soft)]',
      border: 'border-[var(--status-warning-border)]',
      text: 'text-[var(--status-warning-text)]',
      Icon: Clock,
    },
    Asignada: {
      bg: 'bg-[var(--bg-subtle)]',
      border: 'border-[var(--border-default)]',
      text: 'text-[var(--text-primary)]',
      Icon: UserCheck,
    },
    'En proceso': {
      bg: 'bg-[var(--brand-primary-soft)]',
      border: 'border-[var(--brand-primary-border)]',
      text: 'text-[var(--brand-primary-text)]',
      Icon: Wrench,
    },
    Finalizada: {
      bg: 'bg-[var(--status-success-soft)]',
      border: 'border-[var(--status-success-border)]',
      text: 'text-[var(--status-success-text)]',
      Icon: CheckCircle2,
    },
    Cancelada: {
      bg: 'bg-[var(--bg-subtle)]',
      border: 'border-[var(--border-subtle)]',
      text: 'text-[var(--text-muted)]',
      Icon: MinusCircle,
    },
    Rechazada: {
      bg: 'bg-[var(--status-danger-soft)]',
      border: 'border-[var(--status-danger-border)]',
      text: 'text-[var(--status-danger-text)]',
      Icon: XCircle,
    },
  };

  const { bg, border, text, Icon } = styles[estado];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[40px] border text-[12px] font-[480] tracking-[0.01em] whitespace-nowrap ${bg} ${border} ${text}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{estado}</span>
    </span>
  );
}

export function PrioridadLabel({ prioridad }: { prioridad?: PrioridadNombre | null }) {
  if (!prioridad) {
    return (
      <span className="inline-flex items-center gap-1 text-[13px] text-[var(--text-muted)] whitespace-nowrap">
        Sin definir
      </span>
    );
  }

  const cfgMap: Record<
    PrioridadNombre,
    { text: string; bg: string; border: string; Icon: React.ComponentType<{ className?: string }> }
  > = {
    Crítica: {
      text: 'text-[var(--status-danger-text)]',
      bg: 'bg-[var(--status-danger-soft)]',
      border: 'border-[var(--status-danger-border)]',
      Icon: AlertOctagon,
    },
    Alta: {
      text: 'text-[var(--status-warning-text)]',
      bg: 'bg-[var(--status-warning-soft)]',
      border: 'border-[var(--status-warning-border)]',
      Icon: ArrowUp,
    },
    Media: {
      text: 'text-[var(--text-primary)]',
      bg: 'bg-[var(--bg-subtle)]',
      border: 'border-[var(--border-default)]',
      Icon: Minus,
    },
    Baja: {
      text: 'text-[var(--text-secondary)]',
      bg: 'bg-[var(--bg-subtle)]',
      border: 'border-[var(--border-subtle)]',
      Icon: ArrowDown,
    },
  };

  const { text, bg, border, Icon } = cfgMap[prioridad];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-[40px] border text-[12px] font-[480] tracking-[0.01em] whitespace-nowrap ${bg} ${border} ${text}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{prioridad}</span>
    </span>
  );
}

/* ==========================================================================
   PILL FILTER CHIPS & FLAT GRAPHITE CONTAINERS
   ========================================================================== */

export function FilterChip({
  active,
  variant = 'primary',
  children,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  active: boolean;
  variant?: 'primary' | 'success';
}) {
  const activeStyle =
    variant === 'success'
      ? 'bg-[var(--status-success)] text-white border-[var(--status-success)] font-[480]'
      : 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)] font-[480]';

  return (
    <button
      type="button"
      aria-pressed={active}
      className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[38px] rounded-[40px] border text-[13px] font-[420] whitespace-nowrap active:scale-[0.97] transition-[background-color,border-color,color,transform] duration-150 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] focus-visible:outline-offset-2 ${
        active
          ? activeStyle
          : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-transparent hover:border-[var(--border-default)] hover:text-[var(--text-primary)]'
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function SurfaceCard({
  children,
  className = '',
  padded = true,
}: {
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
}) {
  const prefersReducedMotion = useReducedMotion();
  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.06 }}
      transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
      className={`surface-card ${padded ? 'p-6 sm:p-8' : ''} ${className}`}
    >
      {children}
    </motion.div>
  );
}

export function AlertBanner({
  variant = 'error',
  children,
  className = '',
  'data-testid': dataTestId,
}: {
  variant?: 'error' | 'warning' | 'success' | 'info' | 'ai';
  children: React.ReactNode;
  className?: string;
  'data-testid'?: string;
}) {
  const styles = {
    error: {
      wrap: 'bg-[var(--status-danger-soft)] border-[var(--status-danger-border)] text-[var(--status-danger-text)]',
      role: 'alert' as const,
      Icon: AlertCircle,
    },
    warning: {
      wrap: 'bg-[var(--status-warning-soft)] border-[var(--status-warning-border)] text-[var(--status-warning-text)]',
      role: 'status' as const,
      Icon: AlertTriangle,
    },
    success: {
      wrap: 'bg-[var(--status-success-soft)] border-[var(--status-success-border)] text-[var(--status-success-text)]',
      role: 'status' as const,
      Icon: CheckCircle2,
    },
    info: {
      wrap: 'bg-[var(--bg-subtle)] border-[var(--border-default)] text-[var(--text-primary)]',
      role: 'status' as const,
      Icon: Info,
    },
    ai: {
      wrap: 'bg-[var(--ai-accent-soft)] border-[var(--ai-accent-border)] text-[var(--ai-accent-text)]',
      role: 'status' as const,
      Icon: SlidersHorizontal,
    },
  };

  const { wrap, role, Icon } = styles[variant];
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      role={role}
      data-testid={dataTestId}
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={`flex items-start gap-3 rounded-[12px] border px-4 py-3.5 text-[14px] leading-[1.5] ${wrap} ${className}`}
    >
      <Icon className="w-[18px] h-[18px] shrink-0 mt-0.5" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </motion.div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  backAction,
  actions,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  backAction?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const prefersReducedMotion = useReducedMotion();
  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-4"
    >
      {backAction && <div>{backAction}</div>}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[var(--border-subtle)]">
        <div className="space-y-2.5 max-w-[700px]">
          {eyebrow && (
            <p className="nav-label text-[var(--text-muted)]">
              {eyebrow}
            </p>
          )}
          <h1 className="text-[28px] sm:text-[34px] lg:text-[42px] leading-[1.15] tracking-[0.012em] font-[480] text-[var(--text-primary)]">
            {title}
          </h1>
          {description && (
            <p className="body-readable text-[var(--text-secondary)] max-w-[620px]">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3 shrink-0">{actions}</div>}
      </div>
    </motion.div>
  );
}

/* ==========================================================================
   MERCURY FORM PRIMITIVES
   32px pill radius for single-line inputs, 12px radius for multi-line textareas
   ========================================================================== */

export function FieldLabel({
  htmlFor,
  children,
  required,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-[13px] font-[480] tracking-[0.005em] text-[var(--text-secondary)] mb-2"
    >
      {children}
      {required && (
        <span aria-hidden="true" className="text-[var(--text-muted)] ml-1">
          *
        </span>
      )}
    </label>
  );
}

export function FieldError({ message, id }: { message?: string | null; id?: string }) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="mt-2 flex items-start gap-1.5 text-[13px] font-[420] text-[var(--status-danger-text)]"
    >
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

export const inputBaseClass =
  'w-full bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border border-[var(--border-default)] hover:border-[var(--border-strong)] focus:border-[var(--text-primary)] rounded-[32px] px-5 py-2.5 min-h-[44px] text-[15px] font-[400] transition-[border-color,background-color] duration-150 outline-none';

export const textareaBaseClass =
  'w-full bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border border-[var(--border-default)] hover:border-[var(--border-strong)] focus:border-[var(--text-primary)] rounded-[12px] px-4 py-3 text-[15px] font-[400] leading-[1.5] transition-[border-color,background-color] duration-150 outline-none';

/* ==========================================================================
   MODAL DIALOG (WCAG 2.2 Focus Restoration + Escape + Flat Surface)
   ========================================================================== */

export function ModalDialog({
  open,
  title,
  onClose,
  children,
  maxWidth = 'max-w-[560px]',
  zIndexClass = 'z-50',
  hideTitle = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
  zIndexClass?: string;
  hideTitle?: boolean;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const backdropPointerDownRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    lockPageScroll();

    const focusTimer = window.setTimeout(() => {
      if (dialogRef.current && !dialogRef.current.contains(document.activeElement)) {
        dialogRef.current.focus({ preventScroll: true });
      }
    }, 10);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      // Keyboard focus trap inside active modal dialog (WCAG 2.2)
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey);
      unlockPageScroll();
      previousFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, [open]);

  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          data-modal-layer={zIndexClass !== 'z-50' ? 'top' : undefined}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-4 sm:p-6 bg-[var(--bg-overlay)] backdrop-blur-sm overscroll-contain`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onPointerDown={(e) => {
            backdropPointerDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (backdropPointerDownRef.current && e.target === e.currentTarget) {
              onClose();
            }
            backdropPointerDownRef.current = false;
          }}
        >
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={`w-full ${maxWidth} surface-elevated p-6 sm:p-8 max-h-[90vh] overflow-y-auto overscroll-contain outline-none`}
          >
            {hideTitle ? (
              <div className="flex items-center justify-end pb-2">
                <h2 id={titleId} className="sr-only">
                  {title}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar diálogo"
                  title="Cerrar"
                  className="text-[var(--text-secondary)] bg-[var(--bg-subtle)] border border-[var(--border-default)] hover:text-[var(--status-danger-text)] hover:bg-[var(--status-danger-soft)] hover:border-[var(--status-danger)]/40 p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full transition-[background-color,color,border-color] duration-150 cursor-pointer shrink-0 -mt-2 -mr-2"
                >
                  <X className="w-[18px] h-[18px]" strokeWidth={2.25} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="flex items-start justify-between gap-4 pb-5 mb-6 border-b border-[var(--border-subtle)]">
                <h2
                  id={titleId}
                  className="text-[21px] sm:text-[24px] leading-[1.2] tracking-[0.015em] font-[480] text-[var(--text-primary)]"
                >
                  {title}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar diálogo"
                  title="Cerrar"
                  className="text-[var(--text-secondary)] bg-[var(--bg-subtle)] border border-[var(--border-default)] hover:text-[var(--status-danger-text)] hover:bg-[var(--status-danger-soft)] hover:border-[var(--status-danger)]/40 p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full transition-[background-color,color,border-color] duration-150 cursor-pointer shrink-0 -mt-1 -mr-1"
                >
                  <X className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
                </button>
              </div>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ==========================================================================
   SKELETON & EMPTY STATES
   ========================================================================== */

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div
      className="surface-card divide-y divide-[var(--border-subtle)] overflow-hidden"
      aria-busy="true"
      aria-label="Cargando contenido"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-[60px] w-full px-6 flex items-center justify-between gap-5 animate-pulse"
        >
          <div className="h-3 w-1/5 bg-[var(--bg-subtle)] rounded-full" />
          <div className="h-3 w-2/5 bg-[var(--bg-subtle)] rounded-full" />
          <div className="h-3 w-1/6 bg-[var(--bg-subtle)] rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  const prefersReducedMotion = useReducedMotion();
  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="surface-card px-8 py-14 flex flex-col items-center text-center gap-3"
    >
      <div
        aria-hidden="true"
        className="w-11 h-11 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-secondary)] mb-1"
      >
        <Info className="w-5 h-5" />
      </div>
      <p className="font-display text-[21px] font-[480] tracking-[0.015em] text-[var(--text-primary)]">
        {title}
      </p>
      {description && (
        <p className="body-readable text-[var(--text-secondary)] max-w-[480px]">
          {description}
        </p>
      )}
      {action && <div className="pt-4">{action}</div>}
    </motion.div>
  );
}
