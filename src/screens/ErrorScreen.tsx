import React from 'react';
import { Home, SearchX, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PrimaryButton, SurfaceCard } from '../components/CommonUI';

export function ErrorScreen({
  tipo = 'no-encontrado',
}: {
  tipo?: 'sin-permiso' | 'no-encontrado';
}) {
  const { navigate } = useApp();
  const isDenied = tipo === 'sin-permiso';

  return (
    <section className="py-16 sm:py-24 flex justify-center">
      <SurfaceCard className="max-w-[540px] w-full text-center space-y-6 p-8 sm:p-10">
        <div className="flex justify-center">
          <span
            aria-hidden="true"
            className="w-12 h-12 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-primary)]"
          >
            {isDenied ? <ShieldAlert className="w-6 h-6" /> : <SearchX className="w-6 h-6" />}
          </span>
        </div>

        <div className="space-y-2.5">
          <p className="nav-label text-[var(--text-muted)]">
            {isDenied ? 'Acceso denegado' : 'No encontrado'}
          </p>
          <h1 className="text-[28px] sm:text-[32px] leading-[1.15] tracking-[0.015em] font-[480] text-[var(--text-primary)]">
            {isDenied ? 'No tiene permiso para ver esta sección.' : 'No encontrado.'}
          </h1>
          <p className="body-readable text-[var(--text-secondary)]">
            {isDenied
              ? 'Su perfil actual no cuenta con autorización para acceder a este recurso.'
              : 'El elemento solicitado no existe o no se encuentra disponible para su usuario.'}
          </p>
        </div>

        <div className="pt-2 flex justify-center">
          <PrimaryButton onClick={() => navigate('/')}>
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>Ir al inicio</span>
          </PrimaryButton>
        </div>
      </SurfaceCard>
    </section>
  );
}
