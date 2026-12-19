import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiClient } from './api/client.js';
import AdminLoginSheet from './components/auth/AdminLoginSheet.jsx';
import CalendarFilterBar from './components/calendar/CalendarFilterBar.jsx';
import CalendarManagerSheet from './components/calendar/CalendarManagerSheet.jsx';
import WeekStrip from './components/calendar/WeekStrip.jsx';
import EventFormSheet from './components/events/EventFormSheet.jsx';
import PeopleSection from './components/people/PeopleSection.jsx';
import SubEventFormSheet from './components/subEvents/SubEventFormSheet.jsx';
import SubEventTree from './components/subEvents/SubEventTree.jsx';
import UsersRolesSection from './components/users/UsersRolesSection.jsx';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  EditIcon,
  PlusIcon,
  TrashIcon,
  UsersIcon,
} from './components/ui/Icons.jsx';
import {
  formatDayHeading,
  formatTimeRange,
  getMonthRange,
  toDateKey,
} from './utils/dateFormat.js';

export default function App() {
  const [activeTab, setActiveTab] = useState('agenda'); // 'agenda' | 'people' | 'users'
  const [calendars, setCalendars] = useState([]);
  const [people, setPeople] = useState([]);
  const [roles, setRoles] = useState([]);
  const [availablePermissions, setAvailablePermissions] = useState([]);
  const [users, setUsers] = useState([]);

  const [authState, setAuthState] = useState({
    authRequired: false,
    isAuthenticated: true,
    user: null,
  });
  const [isLoginOpen, setIsLoginOpen] = useState(false);

  const [selectedCalendarIds, setSelectedCalendarIds] = useState([]);
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [viewMode, setViewMode] = useState('day'); // 'day' | 'month'
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // Selected event detail state
  const [activeEvent, setActiveEvent] = useState(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  // Bottom sheets state
  const [isCalendarManagerOpen, setIsCalendarManagerOpen] = useState(false);
  const [isEventFormOpen, setIsEventFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [isSubEventFormOpen, setIsSubEventFormOpen] = useState(false);
  const [editingSubEvent, setEditingSubEvent] = useState(null);
  const [parentSubEvent, setParentSubEvent] = useState(null);

  const hasPermission = useCallback(
    (permission) => {
      if (!authState.authRequired) return true;
      if (!authState.isAuthenticated || !authState.user) return false;
      return Array.isArray(authState.user.permissions)
        ? authState.user.permissions.includes(permission)
        : false;
    },
    [authState],
  );

  const canManageCalendars = hasPermission('calendars:write');
  const canWriteEvents = hasPermission('events:write');
  const canDeleteEvents = hasPermission('events:delete');
  const canWriteSubEvents = hasPermission('sub_events:write');
  const canWritePeople = hasPermission('people:write');
  const canDeletePeople = hasPermission('people:delete');
  const canManageUsers = hasPermission('users:manage');

  const loadCalendars = useCallback(async () => {
    const data = await apiClient.getCalendars();
    setCalendars(data.calendars || []);
  }, []);

  const loadPeople = useCallback(async () => {
    const data = await apiClient.getPeople();
    setPeople(data.people || []);
  }, []);

  const loadUsersAndRoles = useCallback(async () => {
    const [rolesData, usersData] = await Promise.all([apiClient.getRoles(), apiClient.getUsers()]);
    setRoles(rolesData.roles || []);
    setAvailablePermissions(rolesData.availablePermissions || []);
    setUsers(usersData.users || []);
  }, []);

  const loadEvents = useCallback(async () => {
    const { from, to } = getMonthRange(selectedDate);
    const data = await apiClient.getEvents({
      from,
      to,
      calendarIds: selectedCalendarIds,
    });
    setEvents(data.events || []);
  }, [selectedDate, selectedCalendarIds]);

  const loadEventDetail = useCallback(async (eventId) => {
    setIsLoadingDetail(true);
    try {
      const data = await apiClient.getEventDetail(eventId);
      setActiveEvent(data.event);
    } catch (error) {
      setErrorMessage(error.message || 'No se pudo cargar el detalle del evento.');
    } finally {
      setIsLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setErrorMessage('');

    Promise.all([apiClient.getSession(), loadCalendars(), loadPeople(), loadEvents()])
      .then(([session]) => {
        if (isMounted && session) {
          setAuthState(session);
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.message || 'Error al cargar los datos.');
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [loadCalendars, loadPeople, loadEvents]);

  useEffect(() => {
    if (canManageUsers) {
      loadUsersAndRoles().catch(() => {});
    } else {
      setRoles([]);
      setUsers([]);
    }
  }, [canManageUsers, loadUsersAndRoles]);

  const eventDateKeys = useMemo(() => {
    const keys = new Set();
    for (const item of events) {
      keys.add(toDateKey(item.startAt));
    }
    return keys;
  }, [events]);

  const visibleEvents = useMemo(() => {
    if (viewMode === 'month') return events;
    const selectedKey = toDateKey(selectedDate);
    return events.filter((item) => toDateKey(item.startAt) === selectedKey);
  }, [events, selectedDate, viewMode]);

  function handleToggleCalendar(calendarId) {
    setSelectedCalendarIds((prev) =>
      prev.includes(calendarId) ? prev.filter((id) => id !== calendarId) : [...prev, calendarId],
    );
  }

  function handleShiftWeek(days) {
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(prev.getDate() + days);
      return next;
    });
  }

  async function handleLogin(username, password) {
    const data = await apiClient.login(username, password);
    setAuthState((prev) => ({
      ...prev,
      isAuthenticated: true,
      user: data.user,
    }));
  }

  async function handleLogout() {
    await apiClient.logout();
    setAuthState((prev) => ({
      ...prev,
      isAuthenticated: false,
      user: null,
    }));
    if (activeTab === 'users') setActiveTab('agenda');
  }

  async function handleCreateCalendar(payload) {
    await apiClient.createCalendar(payload);
    await loadCalendars();
  }

  async function handleDeleteCalendar(calendar) {
    const confirmed = window.confirm(`¿Eliminar o archivar el calendario "${calendar.name}"?`);
    if (!confirmed) return;

    await apiClient.deleteCalendar(calendar.id);
    setSelectedCalendarIds((prev) => prev.filter((id) => id !== calendar.id));
    await Promise.all([loadCalendars(), loadEvents()]);
  }

  async function handleSaveEvent(payload) {
    if (editingEvent) {
      await apiClient.updateEvent(editingEvent.id, payload);
      await loadEvents();
      if (activeEvent && activeEvent.id === editingEvent.id) {
        await loadEventDetail(editingEvent.id);
      }
    } else {
      const { event } = await apiClient.createEvent(payload);
      await loadEvents();
      setSelectedDate(new Date(event.startAt));
    }
    setEditingEvent(null);
  }

  async function handleDeleteEvent(eventToDelete) {
    const confirmed = window.confirm(
      `¿Eliminar el evento "${eventToDelete.title}" y todos sus sub-eventos?`,
    );
    if (!confirmed) return;

    await apiClient.deleteEvent(eventToDelete.id);
    setActiveEvent(null);
    await loadEvents();
  }

  async function handleSaveSubEvent(payload) {
    if (!activeEvent) return;
    if (editingSubEvent) {
      await apiClient.updateSubEvent(editingSubEvent.id, payload);
    } else {
      await apiClient.createSubEvent(activeEvent.id, payload);
    }
    setEditingSubEvent(null);
    setParentSubEvent(null);
    await Promise.all([loadEventDetail(activeEvent.id), loadEvents()]);
  }

  async function handleDeleteSubEvent(subEvent) {
    const confirmed = window.confirm(
      `¿Eliminar "${subEvent.title}" y cualquier sub-evento anidado dentro de él?`,
    );
    if (!confirmed) return;

    await apiClient.deleteSubEvent(subEvent.id);
    await Promise.all([loadEventDetail(activeEvent.id), loadEvents()]);
  }

  async function handleDeletePerson(person) {
    const confirmed = window.confirm(`¿Eliminar a "${person.fullName}" del directorio?`);
    if (!confirmed) return;
    await apiClient.deletePerson(person.id);
    await loadPeople();
  }

  async function handleDeleteUser(user) {
    const confirmed = window.confirm(`¿Eliminar al usuario "@${user.username}"?`);
    if (!confirmed) return;
    await apiClient.deleteUser(user.id);
    await Promise.all([loadUsersAndRoles(), loadPeople()]);
  }

  async function handleDeleteRole(role) {
    const confirmed = window.confirm(`¿Eliminar el rol "${role.name}"?`);
    if (!confirmed) return;
    await apiClient.deleteRole(role.id);
    await loadUsersAndRoles();
  }

  return (
    <div className="min-h-dvh bg-slate-50 pb-28 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          {activeEvent ? (
            <button
              type="button"
              onClick={() => setActiveEvent(null)}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl pr-3 text-sm font-semibold text-slate-800 hover:text-slate-950"
            >
              <ChevronLeftIcon />
              Volver a la agenda
            </button>
          ) : (
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">CronoApp</h1>
              <p className="text-xs text-slate-500">
                {authState.user
                  ? `@${authState.user.username} · ${authState.user.roleName}`
                  : 'Cronogramas de la iglesia'}
              </p>
            </div>
          )}

          {!activeEvent ? (
            <div className="flex items-center gap-2">
              {authState.authRequired ? (
                authState.isAuthenticated ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="min-h-[36px] rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Salir
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsLoginOpen(true)}
                    className="min-h-[36px] rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Ingresar
                  </button>
                )
              ) : null}

              {activeTab === 'agenda' ? (
                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setViewMode('day')}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
                      viewMode === 'day' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    Día
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('month')}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
                      viewMode === 'month' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    Mes
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-4">
        {errorMessage ? (
          <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMessage}
          </div>
        ) : null}

        {activeEvent ? (
          <section aria-label="Detalle del evento" className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-white"
                  style={{ backgroundColor: activeEvent.calendarColor || '#2563EB' }}
                >
                  {activeEvent.calendarName}
                </span>

                {canWriteEvents || canDeleteEvents ? (
                  <div className="flex items-center gap-1">
                    {canWriteEvents ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEvent(activeEvent);
                          setIsEventFormOpen(true);
                        }}
                        aria-label="Editar evento"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                      >
                        <EditIcon />
                      </button>
                    ) : null}
                    {canDeleteEvents ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(activeEvent)}
                        aria-label="Eliminar evento"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-red-500 hover:bg-red-50"
                      >
                        <TrashIcon />
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <h2 className="mt-3 text-xl font-bold text-slate-900">{activeEvent.title}</h2>

              <div className="mt-2.5 space-y-1.5 text-sm text-slate-600">
                <p className="flex items-center gap-2">
                  <ClockIcon className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>
                    {formatDayHeading(new Date(activeEvent.startAt))} ·{' '}
                    {formatTimeRange(activeEvent.startAt, activeEvent.endAt, activeEvent.isAllDay)}
                  </span>
                </p>

                {activeEvent.assignees && activeEvent.assignees.length > 0 ? (
                  <p className="flex items-center gap-2">
                    <UsersIcon className="h-4 w-4 shrink-0 text-slate-400" />
                    <span>{activeEvent.assignees.join(', ')}</span>
                  </p>
                ) : null}

                {activeEvent.location ? (
                  <p className="text-xs font-medium text-slate-500">
                    Lugar: {activeEvent.location}
                  </p>
                ) : null}
              </div>

              {activeEvent.description ? (
                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                  {activeEvent.description}
                </p>
              ) : null}
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Cronograma de sub-eventos ({activeEvent.subEventCount ?? 0})
                </h3>
                {canWriteSubEvents ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSubEvent(null);
                      setParentSubEvent(null);
                      setIsSubEventFormOpen(true);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <PlusIcon className="h-4 w-4" />
                    Agregar sub-evento
                  </button>
                ) : null}
              </div>

              {isLoadingDetail ? (
                <p className="py-6 text-center text-sm text-slate-500">Cargando cronograma...</p>
              ) : (
                <SubEventTree
                  subEvents={activeEvent.subEvents}
                  accentColor={activeEvent.calendarColor}
                  canEdit={canWriteSubEvents}
                  onAddChild={(node) => {
                    setEditingSubEvent(null);
                    setParentSubEvent(node);
                    setIsSubEventFormOpen(true);
                  }}
                  onEdit={(node) => {
                    setParentSubEvent(null);
                    setEditingSubEvent(node);
                    setIsSubEventFormOpen(true);
                  }}
                  onDelete={handleDeleteSubEvent}
                />
              )}
            </div>
          </section>
        ) : activeTab === 'people' ? (
          <PeopleSection
            people={people}
            roles={roles}
            canWrite={canWritePeople}
            canDelete={canDeletePeople}
            canManageUsers={canManageUsers}
            onCreatePerson={async (payload) => {
              await apiClient.createPerson(payload);
              await loadPeople();
            }}
            onUpdatePerson={async (id, payload) => {
              await apiClient.updatePerson(id, payload);
              await loadPeople();
            }}
            onDeletePerson={handleDeletePerson}
            onConvertToUser={async (personId, payload) => {
              await apiClient.convertPersonToUser(personId, payload);
              await Promise.all([loadPeople(), loadUsersAndRoles()]);
            }}
          />
        ) : activeTab === 'users' && canManageUsers ? (
          <UsersRolesSection
            users={users}
            roles={roles}
            availablePermissions={availablePermissions}
            onCreateUser={async (payload) => {
              await apiClient.createUser(payload);
              await loadUsersAndRoles();
            }}
            onUpdateUser={async (id, payload) => {
              await apiClient.updateUser(id, payload);
              await loadUsersAndRoles();
            }}
            onDeleteUser={handleDeleteUser}
            onCreateRole={async (payload) => {
              await apiClient.createRole(payload);
              await loadUsersAndRoles();
            }}
            onDeleteRole={handleDeleteRole}
          />
        ) : (
          <div className="space-y-4">
            <CalendarFilterBar
              calendars={calendars}
              selectedCalendarIds={selectedCalendarIds}
              canEdit={canManageCalendars}
              onToggleCalendar={handleToggleCalendar}
              onSelectAll={() => setSelectedCalendarIds([])}
              onOpenManager={() => setIsCalendarManagerOpen(true)}
            />

            <WeekStrip
              selectedDate={selectedDate}
              eventDateKeys={eventDateKeys}
              onSelectDate={setSelectedDate}
              onShiftWeek={handleShiftWeek}
              onGoToday={() => setSelectedDate(new Date())}
            />

            <section aria-label="Lista de eventos">
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-800">
                  {viewMode === 'day'
                    ? formatDayHeading(selectedDate)
                    : 'Todos los eventos del mes'}
                </h2>
                <span className="text-xs font-medium text-slate-500">
                  {visibleEvents.length}{' '}
                  {visibleEvents.length === 1 ? 'actividad' : 'actividades'}
                </span>
              </div>

              {isLoading ? (
                <p className="py-10 text-center text-sm text-slate-500">Cargando actividades...</p>
              ) : visibleEvents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
                  <p className="text-sm font-semibold text-slate-700">
                    No hay actividades programadas
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Toca el botón &ldquo;+&rdquo; para crear un evento y detallar sus sub-eventos.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {visibleEvents.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => loadEventDetail(item.id)}
                        className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition hover:border-slate-300 active:scale-[0.99]"
                      >
                        <span
                          className="h-12 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.calendarColor || '#2563EB' }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-500">
                              {item.calendarName}
                            </span>
                            <span className="text-xs text-slate-300">•</span>
                            <span className="text-xs font-medium text-slate-600">
                              {formatTimeRange(item.startAt, item.endAt, item.isAllDay)}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-base font-bold text-slate-900">
                            {item.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            {item.assignees && item.assignees.length > 0 ? (
                              <span className="truncate">{item.assignees.join(', ')}</span>
                            ) : null}
                            {item.subEventCount > 0 ? (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                                {item.subEventCount}{' '}
                                {item.subEventCount === 1 ? 'sub-evento' : 'sub-eventos'}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <ChevronRightIcon className="h-5 w-5 shrink-0 text-slate-400" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </main>

      {!activeEvent && activeTab === 'agenda' && canWriteEvents ? (
        <button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setIsEventFormOpen(true);
          }}
          aria-label="Crear nuevo evento"
          className="fixed right-5 bottom-20 z-30 inline-flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition hover:bg-slate-800 active:scale-95"
        >
          <PlusIcon className="h-6 w-6" />
        </button>
      ) : null}

      {!activeEvent ? (
        <nav
          aria-label="Navegación principal"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur"
        >
          <div className="mx-auto flex max-w-2xl items-center justify-around px-2 py-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('agenda')}
              className={`flex min-h-[44px] flex-1 flex-col items-center justify-center rounded-xl text-xs font-semibold ${
                activeTab === 'agenda' ? 'text-slate-950' : 'text-slate-400'
              }`}
            >
              Agenda
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('people')}
              className={`flex min-h-[44px] flex-1 flex-col items-center justify-center rounded-xl text-xs font-semibold ${
                activeTab === 'people' ? 'text-slate-950' : 'text-slate-400'
              }`}
            >
              Personas
            </button>
            {canManageUsers ? (
              <button
                type="button"
                onClick={() => setActiveTab('users')}
                className={`flex min-h-[44px] flex-1 flex-col items-center justify-center rounded-xl text-xs font-semibold ${
                  activeTab === 'users' ? 'text-slate-950' : 'text-slate-400'
                }`}
              >
                Usuarios
              </button>
            ) : null}
          </div>
        </nav>
      ) : null}

      <AdminLoginSheet
        isOpen={isLoginOpen}
        onClose={() => setIsLoginOpen(false)}
        onLogin={handleLogin}
      />

      <CalendarManagerSheet
        isOpen={isCalendarManagerOpen}
        calendars={calendars}
        onClose={() => setIsCalendarManagerOpen(false)}
        onCreateCalendar={handleCreateCalendar}
        onDeleteCalendar={handleDeleteCalendar}
      />

      <EventFormSheet
        isOpen={isEventFormOpen}
        calendars={calendars}
        people={people}
        initialEvent={editingEvent}
        defaultDate={selectedDate}
        onClose={() => {
          setIsEventFormOpen(false);
          setEditingEvent(null);
        }}
        onSubmit={handleSaveEvent}
      />

      <SubEventFormSheet
        isOpen={isSubEventFormOpen}
        people={people}
        initialSubEvent={editingSubEvent}
        parentSubEvent={parentSubEvent}
        onClose={() => {
          setIsSubEventFormOpen(false);
          setEditingSubEvent(null);
          setParentSubEvent(null);
        }}
        onSubmit={handleSaveSubEvent}
      />
    </div>
  );
}
