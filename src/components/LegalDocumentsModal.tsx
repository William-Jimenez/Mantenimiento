import React, { useEffect, useState } from 'react';
import { Cookie, FileText, Scale, ShieldCheck } from 'lucide-react';
import { ModalDialog, OutlineButton, PrimaryButton } from './CommonUI';
import {
  COOKIE_CONSENT_STORAGE_KEY,
  COOKIE_CONSENT_TECH_COOKIE,
  openCookiePreferencesModal,
} from '../services/cookieConsent';

export type LegalDocumentType = 'privacidad' | 'cookies' | 'aviso-legal';

export const OPEN_LEGAL_DOCUMENT_EVENT = 'open-legal-document';

export function openLegalDocumentModal(doc: LegalDocumentType): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<LegalDocumentType>(OPEN_LEGAL_DOCUMENT_EVENT, { detail: doc }));
}

export function LegalFooterLinks({ className = '' }: { className?: string }) {
  const linkClass =
    'text-[12px] font-[480] text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4 cursor-pointer transition-colors';

  return (
    <nav aria-label="Documentos legales y privacidad" className={`flex flex-wrap items-center gap-4 ${className}`}>
      <button
        type="button"
        data-testid="footer-link-privacidad"
        onClick={() => openLegalDocumentModal('privacidad')}
        className={linkClass}
      >
        Política de Privacidad
      </button>
      <button
        type="button"
        data-testid="footer-link-cookies"
        onClick={() => openLegalDocumentModal('cookies')}
        className={linkClass}
      >
        Política de Cookies
      </button>
      <button
        type="button"
        data-testid="footer-link-aviso-legal"
        onClick={() => openLegalDocumentModal('aviso-legal')}
        className={linkClass}
      >
        Aviso Legal
      </button>
    </nav>
  );
}

const TABS: Array<{ id: LegalDocumentType; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'privacidad', label: 'Política de Privacidad', icon: ShieldCheck },
  { id: 'cookies', label: 'Política de Cookies', icon: Cookie },
  { id: 'aviso-legal', label: 'Aviso Legal', icon: Scale },
];

export function LegalDocumentsModal() {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<LegalDocumentType>('privacidad');

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<LegalDocumentType>;
      const target = custom.detail;
      if (target === 'privacidad' || target === 'cookies' || target === 'aviso-legal') {
        setActiveTab(target);
      }
      setOpen(true);
    };
    window.addEventListener(OPEN_LEGAL_DOCUMENT_EVENT, handler);
    return () => window.removeEventListener(OPEN_LEGAL_DOCUMENT_EVENT, handler);
  }, []);

  const currentTitle =
    activeTab === 'privacidad'
      ? 'Política de Privacidad (Ley 1581 de 2012)'
      : activeTab === 'cookies'
      ? 'Política de Cookies y Almacenamiento Local'
      : 'Aviso Legal y Condiciones de Uso';

  return (
    <ModalDialog
      open={open}
      title={currentTitle}
      onClose={() => setOpen(false)}
      maxWidth="max-w-[780px]"
      zIndexClass="z-[70]"
    >
      <div className="space-y-5">
        {/* Selector de pestañas */}
        <div
          role="tablist"
          aria-label="Documentos legales"
          className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[12.5px] font-[480] transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary-text)] border border-[var(--brand-primary)]'
                    : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Contenido desplazable */}
        <div className="max-h-[55vh] overflow-y-auto pr-2 space-y-4 text-[13.5px] leading-[1.6] text-[var(--text-secondary)]">
          {activeTab === 'privacidad' && (
            <article className="space-y-4" data-testid="legal-content-privacidad">
              <p className="text-[12px] text-[var(--text-muted)]">
                Última actualización: 04 de diciembre de 2026
              </p>
              <p>
                En <strong className="text-[var(--text-primary)]">[NOMBRE DE LA EMPRESA O RESPONSABLE]</strong>,
                identificado con NIT/C.C. <strong className="text-[var(--text-primary)]">[NÚMERO DE IDENTIFICACIÓN]</strong>,
                domiciliado en <strong className="text-[var(--text-primary)]">[DIRECCIÓN FÍSICA, CIUDAD, COLOMBIA]</strong> y
                correo <strong className="text-[var(--text-primary)]">[CORREO DE PRIVACIDAD]</strong>, protegemos los datos
                personales tratados en <strong className="text-[var(--text-primary)]">OrbitaOps (Plataforma de Solicitudes de Mantenimiento)</strong>{' '}
                conforme a la <strong className="text-[var(--text-primary)]">Ley Estatutaria 1581 de 2012</strong>, el{' '}
                <strong className="text-[var(--text-primary)]">Decreto 1377 de 2013</strong> (Decreto 1074 de 2015) y los
                principios del RGPD.
              </p>

              <section className="space-y-1.5">
                <h3 className="text-[14px] font-[520] text-[var(--text-primary)]">
                  1. Datos personales recopilados
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong className="text-[var(--text-primary)]">Identificación y contacto:</strong> nombres,
                    apellidos, número de documento y correo electrónico.
                  </li>
                  <li>
                    <strong className="text-[var(--text-primary)]">Credenciales de acceso:</strong> contraseña
                    resguardada mediante hash criptográfico PBKDF2-HMAC-SHA256 (nunca en texto plano).
                  </li>
                  <li>
                    <strong className="text-[var(--text-primary)]">Gestión operativa:</strong> descripción de fallas,
                    recursos físicos asociados, registros de trabajo técnico y archivos adjuntos (fotografías o PDF).
                  </li>
                  <li>
                    <strong className="text-[var(--text-primary)]">Seguridad:</strong> preferencias de consentimiento y
                    validación anti-spam y anti-XSS en formularios.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-[14px] font-[520] text-[var(--text-primary)]">
                  2. Finalidades y confidencialidad
                </h3>
                <p>
                  Los datos se utilizan para autenticar usuarios según su rol (<code className="text-[12px]">CLIENTE</code>,{' '}
                  <code className="text-[12px]">EMPLEADO</code> o <code className="text-[12px]">ADMINISTRADOR</code>),
                  tramitar solicitudes de mantenimiento, enviar códigos OTP de recuperación de contraseña y proteger la
                  integridad de la plataforma. Se aplica cifrado HTTPS/HSTS, cabeceras de seguridad HTTP y aislamiento de
                  datos internos frente a clientes.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-[14px] font-[520] text-[var(--text-primary)]">
                  3. Derechos del titular (Acceso, Rectificación y Eliminación)
                </h3>
                <p>
                  De acuerdo con el artículo 8 de la Ley 1581 de 2012, usted tiene derecho a:
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong className="text-[var(--text-primary)]">Acceso y consulta:</strong> conocer y acceder de forma
                    gratuita a sus datos personales objeto de tratamiento.
                  </li>
                  <li>
                    <strong className="text-[var(--text-primary)]">Actualización y rectificación:</strong> corregir datos
                    inexactos, incompletos o desactualizados.
                  </li>
                  <li>
                    <strong className="text-[var(--text-primary)]">Eliminación (supresión) y revocación:</strong> revocar
                    la autorización y solicitar la supresión de sus datos cuando no exista deber legal o contractual de
                    conservarlos.
                  </li>
                  <li>
                    <strong className="text-[var(--text-primary)]">Quejas ante la SIC:</strong> presentar reclamaciones ante
                    la Superintendencia de Industria y Comercio una vez agotado el trámite directo ante el Responsable.
                  </li>
                </ul>
                <p>
                  Para ejercer estos derechos, escriba a{' '}
                  <strong className="text-[var(--text-primary)]">[CORREO DE PRIVACIDAD]</strong>. Las consultas (acceso) se
                  atenderán en máximo <strong className="text-[var(--text-primary)]">10 días hábiles</strong> y los reclamos
                  (rectificación o eliminación) en máximo{' '}
                  <strong className="text-[var(--text-primary)]">15 días hábiles</strong>.
                </p>
              </section>
            </article>
          )}

          {activeTab === 'cookies' && (
            <article className="space-y-4" data-testid="legal-content-cookies">
              <p className="text-[12px] text-[var(--text-muted)]">
                Última actualización: 04 de diciembre de 2026
              </p>
              <p>
                <strong className="text-[var(--text-primary)]">OrbitaOps (Plataforma de Solicitudes de Mantenimiento)</strong>{' '}
                utiliza cookies técnicas y almacenamiento local (<code className="text-[12px]">localStorage</code>)
                estrictamente necesarios para el inicio de sesión, seguridad y conservación de preferencias de idioma y
                tema.
              </p>

              <div className="overflow-x-auto rounded-[10px] border border-[var(--border-subtle)]">
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
                      <th className="py-2 px-3 font-[520]">Nombre / Clave</th>
                      <th className="py-2 px-3 font-[520]">Medio</th>
                      <th className="py-2 px-3 font-[520]">Finalidad</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    <tr>
                      <td className="py-2 px-3 font-mono text-[12px] text-[var(--text-primary)]">
                        {COOKIE_CONSENT_TECH_COOKIE}
                      </td>
                      <td className="py-2 px-3">Cookie técnica</td>
                      <td className="py-2 px-3">Recordar la decisión de consentimiento del usuario.</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-mono text-[12px] text-[var(--text-primary)]">
                        {COOKIE_CONSENT_STORAGE_KEY}
                      </td>
                      <td className="py-2 px-3">localStorage</td>
                      <td className="py-2 px-3">Guardar preferencias por categoría y fecha de versión.</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-mono text-[12px] text-[var(--text-primary)]">
                        plataforma_mantenimiento_v2
                      </td>
                      <td className="py-2 px-3">localStorage</td>
                      <td className="py-2 px-3">Mantener sesión, idioma, tema y estado operativo local.</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <section className="space-y-1.5">
                <h3 className="text-[14px] font-[520] text-[var(--text-primary)]">
                  Bloqueo previo y revocación
                </h3>
                <p>
                  Ningún script de terceros (analítica, mapas o marketing) se carga ni ejecuta hasta que usted haga clic en{' '}
                  <strong className="text-[var(--text-primary)]">«Aceptar todas»</strong> o active la categoría deseada en{' '}
                  <strong className="text-[var(--text-primary)]">«Configurar preferencias»</strong>. Puede cambiar o revocar
                  su decisión en cualquier momento.
                </p>
              </section>

              <div className="pt-1">
                <OutlineButton
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    openCookiePreferencesModal();
                  }}
                >
                  <Cookie className="w-4 h-4" aria-hidden="true" />
                  <span>Cambiar o revocar preferencias de cookies</span>
                </OutlineButton>
              </div>
            </article>
          )}

          {activeTab === 'aviso-legal' && (
            <article className="space-y-4" data-testid="legal-content-aviso-legal">
              <p className="text-[12px] text-[var(--text-muted)]">
                Última actualización: 04 de diciembre de 2026
              </p>
              <section className="space-y-1.5">
                <h3 className="text-[14px] font-[520] text-[var(--text-primary)]">
                  1. Titularidad del sitio web
                </h3>
                <p>
                  Esta aplicación web es operada por{' '}
                  <strong className="text-[var(--text-primary)]">[NOMBRE DE LA EMPRESA O RESPONSABLE]</strong>, con
                  NIT/C.C. <strong className="text-[var(--text-primary)]">[NÚMERO DE IDENTIFICACIÓN]</strong>, domicilio
                  en <strong className="text-[var(--text-primary)]">[DIRECCIÓN FÍSICA, CIUDAD, COLOMBIA]</strong>, teléfono{' '}
                  <strong className="text-[var(--text-primary)]">[TELÉFONO]</strong> y correo{' '}
                  <strong className="text-[var(--text-primary)]">[CORREO DE CONTACTO]</strong>.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-[14px] font-[520] text-[var(--text-primary)]">
                  2. Objeto y condiciones de uso
                </h3>
                <p>
                  La Plataforma está destinada exclusivamente a la radicación, asignación y seguimiento de solicitudes de
                  mantenimiento de equipos, instalaciones, maquinaria y herramientas. El usuario se compromete a hacer un
                  uso lícito, aportar información veraz, custodiar sus credenciales y abstenerse de cargar archivos
                  maliciosos o intentar evadir los controles RBAC.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-[14px] font-[520] text-[var(--text-primary)]">
                  3. Propiedad intelectual y responsabilidad
                </h3>
                <p>
                  El código fuente, diseño visual y contenidos pertenecen a{' '}
                  <strong className="text-[var(--text-primary)]">[NOMBRE DE LA EMPRESA O RESPONSABLE]</strong> o cuentan con
                  autorización de uso. Aunque se aplican controles técnicos de disponibilidad y seguridad, el Responsable no
                  responde por fallos externos de red, fuerza mayor o uso indebido de cuentas por terceros.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-[14px] font-[520] text-[var(--text-primary)]">
                  4. Legislación aplicable
                </h3>
                <p>
                  Este Aviso Legal se rige por las leyes de la{' '}
                  <strong className="text-[var(--text-primary)]">República de Colombia</strong> y cualquier controversia se
                  someterá a los tribunales competentes de{' '}
                  <strong className="text-[var(--text-primary)]">[CIUDAD, COLOMBIA]</strong>.
                </p>
              </section>
            </article>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
          <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ley 1581 de 2012 · RGPD</span>
          </span>
          <PrimaryButton type="button" onClick={() => setOpen(false)}>
            Cerrar
          </PrimaryButton>
        </div>
      </div>
    </ModalDialog>
  );
}
