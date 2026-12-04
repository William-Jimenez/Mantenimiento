import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowRight, Check, FileText, ShieldCheck, UserCheck, Wrench } from 'lucide-react';
import { PrimaryButton } from './CommonUI';
import { CookiePreferencesLink } from './CookieConsentBanner';
import { LegalFooterLinks } from './LegalDocumentsModal';

export interface NarrativeStep {
  id: string;
  number: string;
  eyebrow: string;
  title: string;
  paragraph: string;
  highlights: string[];
  previewKind: 'assets' | 'intake' | 'dispatch' | 'audit';
}

export const SERVICE_NARRATIVE_STEPS: NarrativeStep[] = [
  {
    id: 'que-es-el-servicio',
    number: '01',
    eyebrow: 'Qué es el servicio',
    title: 'Un ecosistema centralizado para la continuidad operativa.',
    paragraph:
      'Nuestra plataforma unifica la recepción, priorización y control de solicitudes de mantenimiento correctivo y preventivo en toda su organización. Desde maquinaria pesada hasta instalaciones críticas y herramientas de precisión, cada activo cuenta con una ficha viva y trazable en un solo punto de control.',
    highlights: [
      'Inventario unificado de activos',
      'Clasificación por criticidad',
      'Visibilidad corporativa 24/7',
    ],
    previewKind: 'assets',
  },
  {
    id: 'como-funciona-el-reporte',
    number: '02',
    eyebrow: 'Cómo funciona',
    title: 'Diagnóstico inicial y radicación estructurada en segundos.',
    paragraph:
      'Cuando ocurre una eventualidad, cualquier colaborador autorizado registra el hallazgo seleccionando el recurso afectado, la categoría técnica del daño y adjuntando evidencia directa. El sistema valida las reglas de negocio al instante y genera un expediente único sin correos dispersos ni papeleo manual.',
    highlights: [
      'Captura guiada sin fricción',
      'Validación automática de datos',
      'Radicación inmediata en cola',
    ],
    previewKind: 'intake',
  },
  {
    id: 'coordinacion-y-ejecucion',
    number: '03',
    eyebrow: 'Coordinación técnica',
    title: 'Asignación inteligente y análisis técnico versionado.',
    paragraph:
      'El equipo de ingeniería y mantenimiento evalúa la solicitud, asigna especialistas según su carga y especialidad, y documenta el diagnóstico de causa raíz junto con los insumos requeridos. Cada iteración del análisis queda registrada con control de versiones para mantener un historial técnico transparente.',
    highlights: [
      'Asignación por especialidad',
      'Versionado de análisis técnico',
      'Bitácora de intervención',
    ],
    previewKind: 'dispatch',
  },
  {
    id: 'cierre-y-auditoria',
    number: '04',
    eyebrow: 'Resolución y control',
    title: 'Cierre verificado e inteligencia preventiva en tiempo real.',
    paragraph:
      'Ningún reporte se cierra sin la validación técnica correspondiente y el registro de la solución definitiva. Las métricas consolidadas permiten identificar activos con fallas recurrentes, optimizar los tiempos de respuesta y transformar las reparaciones reactivas en decisiones de mantenimiento preventivo.',
    highlights: [
      'Auditoría de cierre técnico',
      'Métricas de disponibilidad',
      'Historial por equipo y sede',
    ],
    previewKind: 'audit',
  },
];

function ProductPreviewCard({ kind }: { kind: NarrativeStep['previewKind'] }) {
  if (kind === 'assets') {
    const rows = [
      { code: 'REC-MAQ-001', name: 'Compresor Industrial Atlas 40HP', loc: 'Planta Norte · Zona B', status: 'En atención' },
      { code: 'REC-TI-004', name: 'Servidor de Red Core Rack-02', loc: 'Centro de Datos · Piso 2', status: 'Operativo' },
      { code: 'REC-INS-008', name: 'Tablero Eléctrico Principal T3', loc: 'Edificio Administrativo', status: 'En revisión' },
      { code: 'REC-HER-012', name: 'Torquímetro Digital Calibrado', loc: 'Taller de Precisión', status: 'Operativo' },
    ];

    return (
      <div className="surface-card p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <p className="text-[12px] font-[480] text-[var(--text-muted)] uppercase tracking-[0.06em]">
              Registro de activos
            </p>
            <p className="text-[18px] font-[480] text-[var(--text-primary)] mt-1">
              Inventario operativo activo
            </p>
          </div>
          <span className="px-3 py-1 rounded-[40px] bg-[var(--bg-subtle)] text-[12px] font-mono-code text-[var(--text-secondary)]">
            4 categorías
          </span>
        </div>

        <div className="divide-y divide-[var(--border-subtle)]">
          {rows.map((row) => (
            <div
              key={row.code}
              className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <p className="text-[14px] font-[480] text-[var(--text-primary)] truncate">
                  {row.name}
                </p>
                <p className="text-[12px] text-[var(--text-muted)] mt-0.5 truncate">
                  <span className="font-mono-code">{row.code}</span> · {row.loc}
                </p>
              </div>
              <span className="px-3 py-1 rounded-[40px] bg-[var(--bg-canvas)] text-[12px] text-[var(--text-secondary)] shrink-0">
                {row.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'intake') {
    return (
      <div className="surface-card p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <p className="text-[12px] font-[480] text-[var(--text-muted)] uppercase tracking-[0.06em]">
              Expediente #SOL-2026-014
            </p>
            <p className="text-[18px] font-[480] text-[var(--text-primary)] mt-1">
              Radicación de incidencia
            </p>
          </div>
          <span className="px-3 py-1 rounded-[40px] bg-[var(--bg-subtle)] text-[12px] text-[var(--text-primary)] font-[480]">
            Validado
          </span>
        </div>

        <div className="space-y-3.5">
          <div className="rounded-[12px] bg-[var(--bg-canvas)] px-4 py-3.5 space-y-1">
            <p className="text-[12px] text-[var(--text-muted)]">Recurso seleccionado</p>
            <p className="text-[14px] font-[480] text-[var(--text-primary)]">
              REC-MAQ-001 · Compresor Industrial Atlas 40HP
            </p>
          </div>

          <div className="rounded-[12px] bg-[var(--bg-canvas)] px-4 py-3.5 space-y-1">
            <p className="text-[12px] text-[var(--text-muted)]">Descripción del hallazgo</p>
            <p className="text-[14px] text-[var(--text-secondary)] leading-[1.5]">
              Caída de presión intermitente en la válvula de descarga y vibración inusual durante el ciclo de carga.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[12px] bg-[var(--bg-canvas)] px-4 py-3 flex items-center gap-2.5">
              <FileText className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[13px] text-[var(--text-primary)] truncate">lectura-manometro.jpg</p>
                <p className="text-[11px] font-mono-code text-[var(--text-muted)]">JPEG · 1.4 MB</p>
              </div>
            </div>
            <div className="rounded-[12px] bg-[var(--bg-canvas)] px-4 py-3 flex items-center gap-2.5">
              <FileText className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[13px] text-[var(--text-primary)] truncate">bitacora-turno.pdf</p>
                <p className="text-[11px] font-mono-code text-[var(--text-muted)]">PDF · 420 KB</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'dispatch') {
    const techs = [
      { name: 'Carlos Mendoza', role: 'Especialista Electromecánico', load: '2 activas', active: true },
      { name: 'Valeria Soto', role: 'Ingeniera de Infraestructura', load: '1 activa', active: false },
      { name: 'Diego Herrera', role: 'Técnico de Redes y TI', load: '0 activas', active: false },
    ];

    return (
      <div className="surface-card p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <p className="text-[12px] font-[480] text-[var(--text-muted)] uppercase tracking-[0.06em]">
              Despacho técnico
            </p>
            <p className="text-[18px] font-[480] text-[var(--text-primary)] mt-1">
              Asignación por carga vigente
            </p>
          </div>
          <Wrench className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
        </div>

        <div className="space-y-2.5">
          {techs.map((tech) => (
            <div
              key={tech.name}
              className={`rounded-[12px] px-4 py-3.5 flex items-center justify-between gap-3 ${
                tech.active
                  ? 'bg-[var(--bg-subtle)] border border-[var(--border-strong)]'
                  : 'bg-[var(--bg-canvas)]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <UserCheck className="w-4 h-4 text-[var(--text-secondary)] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[14px] font-[480] text-[var(--text-primary)] truncate">
                    {tech.name}
                  </p>
                  <p className="text-[12px] text-[var(--text-muted)] truncate">{tech.role}</p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-[40px] bg-[var(--bg-surface)] text-[12px] font-mono-code text-[var(--text-secondary)] shrink-0">
                {tech.load}
              </span>
            </div>
          ))}
        </div>

        <div className="pt-2 flex items-center justify-between text-[13px] text-[var(--text-muted)]">
          <span>Clasificación sugerida · v2</span>
          <span className="text-[var(--text-primary)] font-[480]">Mecánica · Prioridad Alta</span>
        </div>
      </div>
    );
  }

  return (
    <div className="surface-card p-6 sm:p-8 space-y-6">
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <p className="text-[12px] font-[480] text-[var(--text-muted)] uppercase tracking-[0.06em]">
            Auditoría de cierre
          </p>
          <p className="text-[18px] font-[480] text-[var(--text-primary)] mt-1">
            Trazabilidad completa de estados
          </p>
        </div>
        <ShieldCheck className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
      </div>

      <ol className="space-y-4 list-none p-0 m-0">
        {[
          { transition: 'En proceso → Finalizada', note: 'Sello mecánico reemplazado y prueba de presión conforme.', date: '14 Nov · 16:40' },
          { transition: 'Asignada → En proceso', note: 'Inicio de intervención en Planta Norte.', date: '14 Nov · 11:15' },
          { transition: 'Pendiente → Asignada', note: 'Asignado a Carlos Mendoza por especialidad.', date: '14 Nov · 09:02' },
        ].map((item, idx) => (
          <li key={item.transition} className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <span
                aria-hidden="true"
                className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                  idx === 0 ? 'bg-[var(--brand-primary)]' : 'bg-[var(--border-strong)]'
                }`}
              />
              <div className="min-w-0">
                <p className="text-[14px] font-[480] text-[var(--text-primary)]">
                  {item.transition}
                </p>
                <p className="text-[13px] text-[var(--text-muted)] mt-0.5 leading-[1.45]">
                  {item.note}
                </p>
              </div>
            </div>
            <span className="font-mono-code text-[11px] text-[var(--text-muted)] whitespace-nowrap shrink-0 mt-0.5">
              {item.date}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

interface ServiceScrollNarrativeProps {
  onBackToLogin: () => void;
}

const MERCURY_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function NarrativeStepRow({ step, index }: { step: NarrativeStep; index: number }) {
  const rowRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const isReversed = index % 2 === 1;

  const { scrollYProgress } = useScroll({
    target: rowRef,
    offset: ['start end', 'end start'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    mass: 0.35,
  });

  const cardY = useTransform(smoothProgress, [0, 0.5, 1], prefersReducedMotion ? [0, 0, 0] : [36, 0, -36]);
  const cardScale = useTransform(
    smoothProgress,
    [0, 0.35, 0.65, 1],
    prefersReducedMotion ? [1, 1, 1, 1] : [0.96, 1, 1, 0.98]
  );
  const copyY = useTransform(smoothProgress, [0, 0.5, 1], prefersReducedMotion ? [0, 0, 0] : [18, 0, -14]);

  return (
    <article
      ref={rowRef}
      id={`pantalla-${step.id}`}
      className="px-4 sm:px-6 lg:px-8 py-[72px] lg:py-[104px] overflow-x-clip"
    >
      <div className="max-w-[1200px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Editorial Copy Column */}
        <motion.div
          style={{ y: copyY }}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.28 }}
          transition={{ duration: 0.65, ease: MERCURY_EASE }}
          className={`lg:col-span-6 space-y-5 will-change-transform ${isReversed ? 'lg:order-2' : ''}`}
        >
          <div className="flex items-center gap-3 text-[12px] font-[480] uppercase tracking-[0.06em] text-[var(--text-muted)]">
            <span>{step.eyebrow}</span>
          </div>

          <h2 className="text-[28px] sm:text-[34px] lg:text-[42px] leading-[1.15] tracking-[0.012em] font-[480] text-[var(--text-primary)]">
            {step.title}
          </h2>

          <p className="body-readable text-[var(--text-secondary)] max-w-[540px]">
            {step.paragraph}
          </p>

          <ul
            aria-label={`Puntos clave de ${step.eyebrow}`}
            className="pt-2 flex flex-wrap gap-2.5 list-none p-0"
          >
            {step.highlights.map((item, i) => (
              <motion.li
                key={item}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.45, delay: 0.12 + i * 0.06, ease: MERCURY_EASE }}
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-[40px] bg-[var(--bg-subtle)] text-[13px] font-[420] text-[var(--text-secondary)]"
              >
                <Check
                  className="w-3.5 h-3.5 shrink-0 text-[var(--text-primary)]"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </motion.li>
            ))}
          </ul>
        </motion.div>

        {/* Product UI Preview Column with Scroll-Linked Float */}
        <motion.div
          style={{ y: cardY, scale: cardScale }}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 34 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.22 }}
          transition={{ duration: 0.72, delay: 0.08, ease: MERCURY_EASE }}
          className={`lg:col-span-6 will-change-transform ${isReversed ? 'lg:order-1' : ''}`}
        >
          <ProductPreviewCard kind={step.previewKind} />
        </motion.div>
      </div>
    </article>
  );
}

export function ServiceScrollNarrative({ onBackToLogin }: ServiceScrollNarrativeProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      id="servicio-narrativa"
      aria-label="Explicación del servicio de mantenimiento"
      className="bg-[var(--bg-canvas)] text-[var(--text-primary)] border-t border-[var(--border-subtle)]"
    >
      <div className="divide-y divide-[var(--border-subtle)]">
        {SERVICE_NARRATIVE_STEPS.map((step, index) => (
          <NarrativeStepRow key={step.id} step={step} index={index} />
        ))}
      </div>

      {/* Bottom CTA Strip */}
      <div className="border-t border-[var(--border-subtle)] px-4 sm:px-6 lg:px-8 py-[72px] bg-[var(--bg-canvas)]">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 28, scale: 0.985 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.65, ease: MERCURY_EASE }}
          className="max-w-[1200px] w-full mx-auto surface-card p-8 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 will-change-transform"
        >
          <div className="space-y-2 max-w-[600px]">
            <p className="nav-label text-[var(--text-muted)]">
              ¿Listo para gestionar sus solicitudes?
            </p>
            <p className="font-display text-[24px] sm:text-[28px] leading-[1.2] tracking-[0.015em] font-[480] text-[var(--text-primary)]">
              Inicie sesión con su cuenta corporativa en la vista principal.
            </p>
          </div>
          <PrimaryButton onClick={onBackToLogin} className="shrink-0">
            <span>Iniciar sesión</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </PrimaryButton>
        </motion.div>
      </div>

      {/* Quiet Mercury Disclaimer Strip */}
      <footer className="border-t border-[var(--border-subtle)] px-4 sm:px-6 lg:px-8 py-7 bg-[var(--bg-canvas)]">
        <div className="max-w-[1200px] w-full mx-auto flex flex-col items-center justify-center text-center gap-3 text-[12px] font-[480] tracking-[0.01em] text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <LegalFooterLinks className="justify-center" />
            <CookiePreferencesLink />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11.5px]">
            <span>OrbitaOps · Plataforma Corporativa de Solicitudes de Mantenimiento</span>
            <span aria-hidden="true">·</span>
            <span>Control de acceso RBAC · Historial versionado · Auditoría operativa</span>
          </div>
        </div>
      </footer>
    </section>
  );
}
