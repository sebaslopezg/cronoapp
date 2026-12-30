import { useState } from 'react';
import { formatSubEventTiming } from '../../utils/dateFormat.js';
import {
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  EditIcon,
  PlusIcon,
  TrashIcon,
  UsersIcon,
} from '../ui/Icons.jsx';

function SubEventNode({ node, level, accentColor, timeFormat, canEdit, onAddChild, onEdit, onDelete }) {
  const [isExpanded, setIsExpanded] = useState(true);
  const hasChildren = Array.isArray(node.children) && node.children.length > 0;
  // Cap visual indentation on mobile so deeply nested trees never overflow horizontally
  const visualIndentClass = level === 0 ? '' : level === 1 ? 'ml-3.5' : 'ml-3';

  return (
    <div
      className={`${visualIndentClass} ${
        level > 0 ? 'border-l-2 border-slate-200 pl-3 dark:border-slate-700' : ''
      }`}
    >
      <article className="mb-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                style={{ backgroundColor: accentColor || '#0f172a' }}
              >
                <ClockIcon className="h-3 w-3" />
                {formatSubEventTiming(node, timeFormat)}
              </span>
              {level > 0 ? (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Nivel {level + 1}
                </span>
              ) : null}
            </div>

            <h4 className="mt-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              {node.title}
            </h4>

            {node.assignees && node.assignees.length > 0 ? (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <UsersIcon className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                <span className="truncate">{node.assignees.join(', ')}</span>
              </p>
            ) : null}

            {node.comments ? (
              <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {node.comments}
              </p>
            ) : null}
          </div>

          {hasChildren ? (
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-label={isExpanded ? 'Contraer sub-eventos' : 'Expandir sub-eventos'}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              {isExpanded ? <ChevronDownIcon /> : <ChevronRightIcon />}
            </button>
          ) : null}
        </div>

        {canEdit ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onAddChild(node)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-100 px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              Sub-evento
            </button>
            <button
              type="button"
              onClick={() => onEdit(node)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <EditIcon className="h-3.5 w-3.5" />
              Editar
            </button>
            <button
              type="button"
              onClick={() => onDelete(node)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
            >
              <TrashIcon className="h-3.5 w-3.5" />
              Eliminar
            </button>
          </div>
        ) : null}
      </article>

      {hasChildren && isExpanded ? (
        <div className="mt-1">
          {node.children.map((child) => (
            <SubEventNode
              key={child.id}
              node={child}
              level={level + 1}
              accentColor={accentColor}
              timeFormat={timeFormat}
              canEdit={canEdit}
              onAddChild={onAddChild}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function SubEventTree({
  subEvents,
  accentColor,
  timeFormat = '12h',
  canEdit = true,
  onAddChild,
  onEdit,
  onDelete,
}) {
  if (!subEvents || subEvents.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-900">
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          Aún no hay sub-eventos
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Agrega el primer bloque del cronograma para detallar horarios, encargados y comentarios.
        </p>
      </div>
    );
  }

  return (
    <div>
      {subEvents.map((node) => (
        <SubEventNode
          key={node.id}
          node={node}
          level={0}
          accentColor={accentColor}
          timeFormat={timeFormat}
          canEdit={canEdit}
          onAddChild={onAddChild}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
