import { useEffect, useState } from 'react';

const INITIAL_CALENDARS = [
  { id: 'union', name: 'Unión', color: '#2563EB' },
  { id: 'association', name: 'Asociación', color: '#7C3AED' },
  { id: 'district', name: 'Distrito', color: '#059669' },
  { id: 'church', name: 'Iglesia', color: '#D97706' },
];

export default function App() {
  const [apiStatus, setApiStatus] = useState('checking');

  useEffect(() => {
    let isMounted = true;

    fetch('/api/health')
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('API error'))))
      .then(() => {
        if (isMounted) setApiStatus('online');
      })
      .catch(() => {
        if (isMounted) setApiStatus('offline');
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">CronoApp</h1>
            <p className="text-xs text-slate-500">Cronogramas de la iglesia</p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              apiStatus === 'online'
                ? 'bg-emerald-50 text-emerald-700'
                : apiStatus === 'offline'
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-slate-100 text-slate-600'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                apiStatus === 'online'
                  ? 'bg-emerald-500'
                  : apiStatus === 'offline'
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
              }`}
            />
            {apiStatus === 'online'
              ? 'API conectada'
              : apiStatus === 'offline'
                ? 'Sin conexión API'
                : 'Verificando...'}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-6">
        <section aria-label="Calendarios iniciales" className="mb-6">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">Calendarios</h2>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {INITIAL_CALENDARS.map((calendar) => (
              <span
                key={calendar.id}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 shadow-xs"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: calendar.color }}
                />
                {calendar.name}
              </span>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">Entorno base listo</h2>
          <p className="mt-1 text-sm text-slate-600">
            La Fase 0 está configurada. En la Fase 1 conectaremos PostgreSQL (Neon) para guardar
            calendarios, eventos y sub-eventos anidados.
          </p>
        </section>
      </main>
    </div>
  );
}
