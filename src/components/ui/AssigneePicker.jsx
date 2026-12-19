import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckIcon, ChevronDownIcon, CloseIcon } from './Icons.jsx';

export default function AssigneePicker({
  id,
  selectedNames = [],
  people = [],
  users = [],
  onChange,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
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

  const options = useMemo(() => {
    const map = new Map();
    for (const person of people) {
      map.set(person.fullName.toLowerCase(), {
        label: person.fullName,
        sublabel: person.username ? `@${person.username}` : 'Persona',
      });
    }
    for (const user of users) {
      const displayName = user.personName || `@${user.username}`;
      const key = displayName.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          label: displayName,
          sublabel: `Usuario · ${user.roleName || ''}`.trim(),
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label, 'es'));
  }, [people, users]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) => opt.label.toLowerCase().includes(q) || opt.sublabel.toLowerCase().includes(q),
    );
  }, [options, query]);

  function toggleName(name) {
    if (selectedNames.includes(name)) {
      onChange(selectedNames.filter((item) => item !== name));
    } else {
      onChange([...selectedNames, name]);
    }
  }

  return (
    <div ref={containerRef} className="relative space-y-2">
      <button
        id={id}
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="field-input flex items-center justify-between gap-2 text-left"
      >
        <span className="truncate text-sm font-medium">
          {selectedNames.length > 0
            ? `${selectedNames.length} ${selectedNames.length === 1 ? 'encargado seleccionado' : 'encargados seleccionados'}`
            : 'Seleccionar encargados'}
        </span>
        <ChevronDownIcon
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {selectedNames.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {selectedNames.map((name) => (
            <span
              key={name}
              className="bg-primary-soft text-primary inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
            >
              <span>{name}</span>
              <button
                type="button"
                onClick={() => toggleName(name)}
                aria-label={`Quitar a ${name}`}
                className="rounded-full p-0.5 hover:bg-black/10"
              >
                <CloseIcon className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      {isOpen ? (
        <div className="z-40 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-2">
            <label
              htmlFor={`${id}-search`}
              className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Buscar persona o usuario
            </label>
            <input
              id={`${id}-search`}
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="field-input min-h-[38px] py-1.5 text-xs"
            />
          </div>

          <div className="max-h-44 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="py-3 text-center text-xs text-slate-500 dark:text-slate-400">
                No se encontraron personas o usuarios registrados.
              </p>
            ) : (
              <ul className="space-y-0.5">
                {filtered.map((opt) => {
                  const isSelected = selectedNames.includes(opt.label);
                  return (
                    <li key={opt.label}>
                      <button
                        type="button"
                        onClick={() => toggleName(opt.label)}
                        className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-sm transition ${
                          isSelected
                            ? 'bg-primary-soft text-primary font-semibold'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm">{opt.label}</p>
                          <p className="truncate text-[11px] opacity-70">{opt.sublabel}</p>
                        </div>
                        {isSelected ? <CheckIcon className="h-4 w-4 shrink-0" /> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
