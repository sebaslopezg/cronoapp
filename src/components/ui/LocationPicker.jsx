import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckIcon, ChevronDownIcon, PlusIcon } from './Icons.jsx';

export default function LocationPicker({
  id,
  value = '',
  locations = [],
  onChange,
  onCreateLocation,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    function handleOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    function handleKey(event) {
      if (event.key === 'Escape') setIsOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return locations;
    return locations.filter((loc) => loc.name.toLowerCase().includes(q));
  }, [locations, query]);

  const exactMatch = locations.some(
    (loc) => loc.name.toLowerCase() === query.trim().toLowerCase(),
  );

  async function handleCreate() {
    const trimmed = query.trim();
    if (!trimmed || !onCreateLocation) return;
    setIsCreating(true);
    try {
      const created = await onCreateLocation(trimmed);
      onChange(created.name);
      setQuery('');
      setIsOpen(false);
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="field-input flex items-center justify-between gap-2 text-left"
      >
        <span className="truncate font-medium">{value || 'Sin lugar'}</span>
        <ChevronDownIcon
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen ? (
        <div className="mt-1.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-2">
            <label
              htmlFor={`${id}-search`}
              className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Buscar o escribir nuevo lugar
            </label>
            <input
              id={`${id}-search`}
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="field-input min-h-[38px] py-1.5 text-xs"
            />
          </div>

          <div className="max-h-40 overflow-y-auto">
            <ul className="space-y-0.5">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setIsOpen(false);
                  }}
                  className={`flex min-h-[38px] w-full items-center justify-between rounded-lg px-2.5 text-left text-xs font-medium ${
                    !value
                      ? 'bg-primary-soft text-primary font-semibold'
                      : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>Sin lugar</span>
                  {!value ? <CheckIcon className="h-4 w-4" /> : null}
                </button>
              </li>

              {filtered.map((loc) => {
                const isSelected = value === loc.name;
                return (
                  <li key={loc.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(loc.name);
                        setIsOpen(false);
                      }}
                      className={`flex min-h-[38px] w-full items-center justify-between rounded-lg px-2.5 text-left text-sm ${
                        isSelected
                          ? 'bg-primary-soft text-primary font-semibold'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate">{loc.name}</span>
                      {isSelected ? <CheckIcon className="h-4 w-4 shrink-0" /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {query.trim() && !exactMatch && onCreateLocation ? (
            <div className="mt-2 border-t border-slate-100 pt-2 dark:border-slate-800">
              <button
                type="button"
                disabled={isCreating}
                onClick={handleCreate}
                className="bg-primary inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-white disabled:opacity-50"
              >
                <PlusIcon className="h-4 w-4" />
                {isCreating ? 'Registrando...' : `Registrar "${query.trim()}"`}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
