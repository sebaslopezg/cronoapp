import { useState } from 'react';
import { getAssigneeDisplayList } from '../../utils/assignees.js';
import { formatTimeValue, toDateKey } from '../../utils/dateFormat.js';
import AssigneePicker from '../ui/AssigneePicker.jsx';
import BottomSheet from '../ui/BottomSheet.jsx';
import DatePicker from '../ui/DatePicker.jsx';
import { ChevronLeftIcon, PlusIcon, TrashIcon } from '../ui/Icons.jsx';
import LocationPicker from '../ui/LocationPicker.jsx';
import Select from '../ui/Select.jsx';
import TimePicker from '../ui/TimePicker.jsx';
import SubEventFormSheet from '../subEvents/SubEventFormSheet.jsx';
import SubEventTree from '../subEvents/SubEventTree.jsx';

function ensureNodeIds(nodes, prefix = 'tpl') {
  if (!Array.isArray(nodes)) return [];
  return nodes.map((node, index) => ({
    ...node,
    id: node.id || `${prefix}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    children: ensureNodeIds(node.children || [], `${prefix}-${index}`),
  }));
}

function addNodeToTree(nodes, parentId, newNode) {
  if (!parentId) return [...nodes, newNode];
  return nodes.map((node) =>
    node.id === parentId
      ? { ...node, children: [...(node.children || []), newNode] }
      : { ...node, children: addNodeToTree(node.children || [], parentId, newNode) },
  );
}

function updateNodeInTree(nodes, targetId, patch) {
  return nodes.map((node) =>
    node.id === targetId
      ? { ...node, ...patch }
      : { ...node, children: updateNodeInTree(node.children || [], targetId, patch) },
  );
}

function deleteNodeFromTree(nodes, targetId) {
  return nodes
    .filter((node) => node.id !== targetId)
    .map((node) => ({
      ...node,
      children: deleteNodeFromTree(node.children || [], targetId),
    }));
}

export default function TemplatesSection({
  templates,
  calendars,
  people,
  users,
  groups = [],
  locations,
  timeFormat,
  canWrite,
  canDelete,
  onCreateTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
  onApplyTemplate,
  onCreateLocation,
}) {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [calendarId, setCalendarId] = useState('');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [assignees, setAssignees] = useState([]);
  const [assigneeGroupIds, setAssigneeGroupIds] = useState([]);
  const [isAllDay, setIsAllDay] = useState(false);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('11:00');
  const [description, setDescription] = useState('');
  const [createError, setCreateError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Apply template state
  const [applyingTemplate, setApplyingTemplate] = useState(null);
  const [applyDate, setApplyDate] = useState(() => toDateKey(new Date()));
  const [applyCalendarId, setApplyCalendarId] = useState('');
  const [applyStartTime, setApplyStartTime] = useState('09:00');
  const [applyEndTime, setApplyEndTime] = useState('11:00');
  const [applyError, setApplyError] = useState('');
  const [isApplying, setIsApplying] = useState(false);

  // Manage sub-events inside a template
  const [editingTreeTemplate, setEditingTreeTemplate] = useState(null);
  const [isSubFormOpen, setIsSubFormOpen] = useState(false);
  const [editingSubNode, setEditingSubNode] = useState(null);
  const [parentSubNode, setParentSubNode] = useState(null);

  function openCreate() {
    setName('');
    setCalendarId(calendars[0]?.id || '');
    setTitle('');
    setLocation('');
    setAssignees([]);
    setAssigneeGroupIds([]);
    setIsAllDay(false);
    setStartTime('09:00');
    setEndTime('11:00');
    setDescription('');
    setCreateError('');
    setIsCreateOpen(true);
  }

  function openApply(tpl) {
    setApplyingTemplate(tpl);
    setApplyDate(toDateKey(new Date()));
    setApplyCalendarId(tpl.calendarId || calendars[0]?.id || '');
    setApplyStartTime(tpl.defaultStartTime || '09:00');
    setApplyEndTime(tpl.defaultEndTime || '11:00');
    setApplyError('');
  }

  async function handleCreateSubmit(event) {
    event.preventDefault();
    if (!name.trim() || !title.trim()) {
      setCreateError('Ingresa el nombre de la plantilla y el título del evento.');
      return;
    }

    setIsSaving(true);
    setCreateError('');
    try {
      await onCreateTemplate({
        name: name.trim(),
        calendarId: calendarId || null,
        title: title.trim(),
        location: location || null,
        assignees,
        assigneeGroupIds,
        isAllDay,
        defaultStartTime: startTime || '09:00',
        defaultEndTime: endTime || '11:00',
        description: description.trim() || null,
        subEvents: [],
      });
      setIsCreateOpen(false);
    } catch (error) {
      setCreateError(error.message || 'No se pudo crear la plantilla.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleApplySubmit(event) {
    event.preventDefault();
    if (!applyDate) {
      setApplyError('Selecciona una fecha.');
      return;
    }

    setIsApplying(true);
    setApplyError('');
    try {
      await onApplyTemplate(applyingTemplate.id, {
        date: applyDate,
        calendarId: applyCalendarId || null,
        startTime: applyStartTime || null,
        endTime: applyEndTime || null,
      });
      setApplyingTemplate(null);
    } catch (error) {
      setApplyError(error.message || 'No se pudo aplicar la plantilla.');
    } finally {
      setIsApplying(false);
    }
  }

  async function handleSaveTemplateSubEvent(payload) {
    if (!editingTreeTemplate) return;
    const currentTree = ensureNodeIds(editingTreeTemplate.subEvents || []);
    let nextTree;
    if (editingSubNode) {
      nextTree = updateNodeInTree(currentTree, editingSubNode.id, payload);
    } else {
      const newNode = {
        ...payload,
        id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        children: [],
      };
      nextTree = addNodeToTree(currentTree, parentSubNode?.id || null, newNode);
    }
    const updated = await onUpdateTemplate(editingTreeTemplate.id, { subEvents: nextTree });
    setEditingTreeTemplate({ ...editingTreeTemplate, subEvents: updated.subEvents || nextTree });
    setEditingSubNode(null);
    setParentSubNode(null);
  }

  async function handleDeleteTemplateSubEvent(node) {
    if (!editingTreeTemplate) return;
    const currentTree = ensureNodeIds(editingTreeTemplate.subEvents || []);
    const nextTree = deleteNodeFromTree(currentTree, node.id);
    const updated = await onUpdateTemplate(editingTreeTemplate.id, { subEvents: nextTree });
    setEditingTreeTemplate({ ...editingTreeTemplate, subEvents: updated.subEvents || nextTree });
  }

  if (editingTreeTemplate) {
    const treeNodes = ensureNodeIds(editingTreeTemplate.subEvents || []);
    return (
      <section aria-label="Sub-eventos de la plantilla" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setEditingTreeTemplate(null)}
            className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-slate-700 dark:text-slate-200"
          >
            <ChevronLeftIcon />
            Volver a plantillas
          </button>
          {canWrite ? (
            <button
              type="button"
              onClick={() => {
                setEditingSubNode(null);
                setParentSubNode(null);
                setIsSubFormOpen(true);
              }}
              className="bg-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-white"
            >
              <PlusIcon className="h-4 w-4" />
              Agregar sub-evento
            </button>
          ) : null}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Plantilla</p>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {editingTreeTemplate.name}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{editingTreeTemplate.title}</p>
        </div>

        <SubEventTree
          subEvents={treeNodes}
          accentColor={editingTreeTemplate.calendarColor}
          timeFormat={timeFormat}
          canEdit={canWrite}
          onAddChild={(node) => {
            setEditingSubNode(null);
            setParentSubNode(node);
            setIsSubFormOpen(true);
          }}
          onEdit={(node) => {
            setParentSubNode(null);
            setEditingSubNode(node);
            setIsSubFormOpen(true);
          }}
          onDelete={handleDeleteTemplateSubEvent}
        />

        <SubEventFormSheet
          isOpen={isSubFormOpen}
          people={people}
          users={users}
          timeFormat={timeFormat}
          initialSubEvent={editingSubNode}
          parentSubEvent={parentSubNode}
          onClose={() => {
            setIsSubFormOpen(false);
            setEditingSubNode(null);
            setParentSubNode(null);
          }}
          onSubmit={handleSaveTemplateSubEvent}
        />
      </section>
    );
  }

  return (
    <section aria-label="Plantillas de eventos" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Plantillas</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Reutiliza eventos y cronogramas prediseñados en cualquier fecha.
          </p>
        </div>
        {canWrite ? (
          <button
            type="button"
            onClick={openCreate}
            className="bg-primary inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-white"
          >
            <PlusIcon className="h-4 w-4" />
            Nueva plantilla
          </button>
        ) : null}
      </div>

      {templates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Aún no hay plantillas guardadas
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Crea una plantilla aquí o guarda cualquier evento existente como plantilla desde su
            detalle.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {templates.map((tpl) => (
            <li
              key={tpl.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {tpl.calendarName ? (
                      <span
                        className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white"
                        style={{ backgroundColor: tpl.calendarColor || '#2563EB' }}
                      >
                        {tpl.calendarName}
                      </span>
                    ) : null}
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {tpl.isAllDay
                        ? 'Todo el día'
                        : `${formatTimeValue(tpl.defaultStartTime, timeFormat)} – ${formatTimeValue(tpl.defaultEndTime, timeFormat)}`}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                    {tpl.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{tpl.title}</p>
                  {getAssigneeDisplayList(tpl).length > 0 ? (
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      Encargados: {getAssigneeDisplayList(tpl).join(', ')}
                    </p>
                  ) : null}
                  {tpl.subEvents && tpl.subEvents.length > 0 ? (
                    <span className="mt-1.5 inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      Incluye {tpl.subEvents.length}{' '}
                      {tpl.subEvents.length === 1 ? 'bloque' : 'bloques'} de sub-eventos
                    </span>
                  ) : null}
                </div>

                {canDelete ? (
                  <button
                    type="button"
                    onClick={() => onDeleteTemplate(tpl)}
                    aria-label={`Eliminar plantilla ${tpl.name}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50"
                  >
                    <TrashIcon />
                  </button>
                ) : null}
              </div>

              {canWrite ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => openApply(tpl)}
                    className="bg-primary-soft text-primary min-h-[38px] rounded-xl px-3.5 text-xs font-semibold"
                  >
                    Usar en una fecha
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingTreeTemplate(tpl)}
                    className="min-h-[38px] rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Gestionar sub-eventos
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <BottomSheet
        isOpen={isCreateOpen}
        title="Nueva plantilla"
        onClose={() => setIsCreateOpen(false)}
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="tpl-name"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Nombre de la plantilla *
            </label>
            <input
              id="tpl-name"
              type="text"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="field-input"
            />
          </div>

          <div>
            <label
              htmlFor="tpl-calendar"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Calendario sugerido
            </label>
            <Select
              id="tpl-calendar"
              value={calendarId}
              onChange={setCalendarId}
              ariaLabel="Calendario sugerido"
              options={calendars.map((c) => ({ value: c.id, label: c.name, color: c.color }))}
            />
          </div>

          <div>
            <label
              htmlFor="tpl-title"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Título del evento *
            </label>
            <input
              id="tpl-title"
              type="text"
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="field-input"
            />
          </div>

          <div>
            <label
              htmlFor="tpl-assignees"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Encargados
            </label>
            <AssigneePicker
              id="tpl-assignees"
              selectedNames={assignees}
              selectedGroupIds={assigneeGroupIds}
              people={people}
              users={users}
              groups={groups}
              onChange={setAssignees}
              onChangeGroups={setAssigneeGroupIds}
            />
          </div>

          <div>
            <label
              htmlFor="tpl-location"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Lugar
            </label>
            <LocationPicker
              id="tpl-location"
              value={location}
              locations={locations}
              onChange={setLocation}
              onCreateLocation={onCreateLocation}
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 dark:border-slate-700 dark:bg-slate-800/60">
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Todo el día
            </span>
            <input
              type="checkbox"
              checked={isAllDay}
              onChange={(event) => setIsAllDay(event.target.checked)}
              className="h-5 w-5 accent-[var(--primary)]"
            />
          </label>

          {!isAllDay ? (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="tpl-start"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Hora de inicio
                </label>
                <TimePicker
                  id="tpl-start"
                  value={startTime}
                  onChange={setStartTime}
                  timeFormat={timeFormat}
                />
              </div>
              <div>
                <label
                  htmlFor="tpl-end"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Hora de finalización
                </label>
                <TimePicker
                  id="tpl-end"
                  value={endTime}
                  onChange={setEndTime}
                  timeFormat={timeFormat}
                />
              </div>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="tpl-desc"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Descripción (opcional)
            </label>
            <textarea
              id="tpl-desc"
              rows={2}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="field-input py-2"
            />
          </div>

          {createError ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{createError}</p>
          ) : null}

          <button
            type="submit"
            disabled={isSaving}
            className="bg-primary w-full min-h-[44px] rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {isSaving ? 'Guardando...' : 'Guardar plantilla'}
          </button>
        </form>
      </BottomSheet>

      <BottomSheet
        isOpen={Boolean(applyingTemplate)}
        title={`Usar plantilla: ${applyingTemplate?.name || ''}`}
        onClose={() => setApplyingTemplate(null)}
      >
        <form onSubmit={handleApplySubmit} className="space-y-4">
          <div>
            <label
              htmlFor="apply-date"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Fecha para el evento
            </label>
            <DatePicker id="apply-date" value={applyDate} onChange={setApplyDate} />
          </div>

          <div>
            <label
              htmlFor="apply-calendar"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Calendario
            </label>
            <Select
              id="apply-calendar"
              value={applyCalendarId}
              onChange={setApplyCalendarId}
              ariaLabel="Calendario"
              options={calendars.map((c) => ({ value: c.id, label: c.name, color: c.color }))}
            />
          </div>

          {!applyingTemplate?.isAllDay ? (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="apply-start"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Hora de inicio
                </label>
                <TimePicker
                  id="apply-start"
                  value={applyStartTime}
                  onChange={setApplyStartTime}
                  timeFormat={timeFormat}
                />
              </div>
              <div>
                <label
                  htmlFor="apply-end"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Hora de finalización
                </label>
                <TimePicker
                  id="apply-end"
                  value={applyEndTime}
                  onChange={setApplyEndTime}
                  timeFormat={timeFormat}
                />
              </div>
            </div>
          ) : null}

          {applyError ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{applyError}</p>
          ) : null}

          <button
            type="submit"
            disabled={isApplying}
            className="bg-primary w-full min-h-[44px] rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {isApplying ? 'Creando evento...' : 'Crear evento desde plantilla'}
          </button>
        </form>
      </BottomSheet>
    </section>
  );
}
