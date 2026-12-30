import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiClient } from './api/client.js';
import AdminLoginSheet from './components/auth/AdminLoginSheet.jsx';
import CalendarFilterBar from './components/calendar/CalendarFilterBar.jsx';
import CalendarManagerSheet from './components/calendar/CalendarManagerSheet.jsx';
import MonthCalendarGrid from './components/calendar/MonthCalendarGrid.jsx';
import WeekStrip from './components/calendar/WeekStrip.jsx';
import EventFormSheet from './components/events/EventFormSheet.jsx';
import PeopleSection from './components/people/PeopleSection.jsx';
import SettingsSection from './components/settings/SettingsSection.jsx';
import SubEventFormSheet from './components/subEvents/SubEventFormSheet.jsx';
import SubEventTree from './components/subEvents/SubEventTree.jsx';
import TemplatesSection from './components/templates/TemplatesSection.jsx';
import ConfirmDialog from './components/ui/ConfirmDialog.jsx';
import UsersRolesSection from './components/users/UsersRolesSection.jsx';
import {
  AgendaIcon,
  BrandLogo,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  EditIcon,
  LogoutIcon,
  PlusIcon,
  SettingsIcon,
  ShieldUsersIcon,
  SunIcon,
  TemplateIcon,
  TrashIcon,
  UsersIcon,
} from './components/ui/Icons.jsx';
import { getAssigneeDisplayList, getAssigneeGroupIds } from './utils/assignees.js';
import {
  formatDayHeading,
  formatTimeRange,
  getMonthRange,
  toDateKey,
} from './utils/dateFormat.js';
import { applyThemeSettings, loadThemeSettings } from './utils/theme.js';

export default function App() {
  const [theme, setTheme] = useState(() => loadThemeSettings());
  const [activeTab, setActiveTab] = useState('agenda'); // 'agenda' | 'templates' | 'people' | 'settings'
  const [settingsTab, setSettingsTab] = useState('appearance'); // 'appearance' | 'users'
  const [calendars, setCalendars] = useState([]);
  const [locations, setLocations] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [people, setPeople] = useState([]);
  const [personGroups, setPersonGroups] = useState([]);
  const [personRoles, setPersonRoles] = useState([]);
  const [roles, setRoles] = useState([]);
  const [availablePermissions, setAvailablePermissions] = useState([]);
  const [users, setUsers] = useState([]);

  const [authState, setAuthState] = useState({
    authRequired: false,
    isAuthenticated: false,
    user: null,
  });
  const [isLoginOpen, setIsLoginOpen] = useState(false);

  const [selectedCalendarIds, setSelectedCalendarIds] = useState([]);
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [isFullCalendarOpen, setIsFullCalendarOpen] = useState(false);
  const [viewMode, setViewMode] = useState('day'); // 'day' | 'month'
  const [confirmState, setConfirmState] = useState(null);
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

  useEffect(() => {
    applyThemeSettings(theme);
  }, [theme]);

  const isLoggedIn = !authState.authRequired || authState.isAuthenticated;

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
  const canViewPeople = isLoggedIn && hasPermission('people:read');
  const canWritePeople = hasPermission('people:write');
  const canDeletePeople = hasPermission('people:delete');
  const canManageUsers = isLoggedIn && hasPermission('users:manage');

  const loadCalendars = useCallback(async () => {
    const data = await apiClient.getCalendars();
    setCalendars(data.calendars || []);
  }, []);

  const loadLocations = useCallback(async () => {
    const data = await apiClient.getLocations();
    setLocations(data.locations || []);
  }, []);

  const loadTemplates = useCallback(async () => {
    const data = await apiClient.getTemplates();
    setTemplates(data.templates || []);
  }, []);

  const loadPeople = useCallback(async () => {
    const data = await apiClient.getPeople();
    setPeople(data.people || []);
  }, []);

  const loadPersonGroups = useCallback(async () => {
    const data = await apiClient.getPersonGroups();
    setPersonGroups(data.groups || []);
  }, []);

  const loadPersonRoles = useCallback(async () => {
    const data = await apiClient.getPersonRoles();
    setPersonRoles(data.roles || []);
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

    Promise.all([
      apiClient.getSession(),
      loadCalendars(),
      loadLocations(),
      loadTemplates(),
      loadEvents(),
    ])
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
  }, [loadCalendars, loadLocations, loadTemplates, loadEvents]);

  useEffect(() => {
    if (canViewPeople) {
      loadPeople().catch(() => {});
      loadPersonGroups().catch(() => {});
      loadPersonRoles().catch(() => {});
    } else {
      setPeople([]);
      setPersonGroups([]);
      setPersonRoles([]);
      if (activeTab === 'people') setActiveTab('agenda');
    }
  }, [canViewPeople, loadPeople, loadPersonGroups, loadPersonRoles, activeTab]);

  useEffect(() => {
    if (canManageUsers) {
      loadUsersAndRoles().catch(() => {});
    } else {
      setRoles([]);
      setUsers([]);
      setSettingsTab('appearance');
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

  function handleShiftMonth(months) {
    setSelectedDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + months, 1));
  }

  function askConfirm({ title, message, confirmLabel = 'Eliminar', onConfirm }) {
    setConfirmState({ title, message, confirmLabel, onConfirm });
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
    if (activeTab === 'people' || (activeTab === 'settings' && settingsTab === 'users')) {
      setActiveTab('agenda');
      setSettingsTab('appearance');
    }
  }

  async function handleCreateCalendar(payload) {
    await apiClient.createCalendar(payload);
    await loadCalendars();
  }

  async function handleUpdateCalendar(id, payload) {
    await apiClient.updateCalendar(id, payload);
    await Promise.all([loadCalendars(), loadEvents(), loadTemplates()]);
  }

  function handleDeleteCalendar(calendar) {
    askConfirm({
      title: 'Eliminar calendario',
      message: `¿Seguro que deseas eliminar o archivar el calendario "${calendar.name}"?`,
      onConfirm: async () => {
        setConfirmState(null);
        try {
          setErrorMessage('');
          await apiClient.deleteCalendar(calendar.id);
          setSelectedCalendarIds((prev) => prev.filter((id) => id !== calendar.id));
          await Promise.all([loadCalendars(), loadEvents()]);
        } catch (error) {
          setErrorMessage(error.message || 'No se pudo eliminar el calendario.');
        }
      },
    });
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

  function handleDeleteEvent(eventToDelete) {
    askConfirm({
      title: 'Eliminar evento',
      message: `¿Seguro que deseas eliminar "${eventToDelete.title}" y todos sus sub-eventos?`,
      onConfirm: async () => {
        setConfirmState(null);
        try {
          setErrorMessage('');
          await apiClient.deleteEvent(eventToDelete.id);
          setActiveEvent(null);
          await loadEvents();
        } catch (error) {
          setErrorMessage(error.message || 'No se pudo eliminar el evento.');
        }
      },
    });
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

  function handleDeleteSubEvent(subEvent) {
    askConfirm({
      title: 'Eliminar sub-evento',
      message: `¿Seguro que deseas eliminar "${subEvent.title}" y cualquier sub-evento anidado dentro de él?`,
      onConfirm: async () => {
        setConfirmState(null);
        try {
          setErrorMessage('');
          await apiClient.deleteSubEvent(subEvent.id);
          await Promise.all([loadEventDetail(activeEvent.id), loadEvents()]);
        } catch (error) {
          setErrorMessage(error.message || 'No se pudo eliminar el sub-evento.');
        }
      },
    });
  }

  function handleDeletePerson(person) {
    askConfirm({
      title: 'Eliminar persona',
      message: `¿Seguro que deseas eliminar a "${person.fullName}" del directorio?`,
      onConfirm: async () => {
        setConfirmState(null);
        try {
          setErrorMessage('');
          await apiClient.deletePerson(person.id);
          await Promise.all([loadPeople(), loadPersonGroups(), loadPersonRoles()]);
        } catch (error) {
          setErrorMessage(error.message || 'No se pudo eliminar la persona.');
        }
      },
    });
  }

  function handleDeleteUser(user) {
    askConfirm({
      title: 'Eliminar usuario',
      message: `¿Seguro que deseas eliminar al usuario "@${user.username}"?`,
      onConfirm: async () => {
        setConfirmState(null);
        try {
          setErrorMessage('');
          await apiClient.deleteUser(user.id);
          await Promise.all([loadUsersAndRoles(), loadPeople()]);
        } catch (error) {
          setErrorMessage(error.message || 'No se pudo eliminar el usuario.');
        }
      },
    });
  }

  function handleDeleteRole(role) {
    askConfirm({
      title: 'Eliminar rol',
      message: `¿Seguro que deseas eliminar el rol "${role.name}"?`,
      onConfirm: async () => {
        setConfirmState(null);
        try {
          setErrorMessage('');
          await apiClient.deleteRole(role.id);
          await loadUsersAndRoles();
        } catch (error) {
          setErrorMessage(error.message || 'No se pudo eliminar el rol.');
        }
      },
    });
  }

  function handleDeleteTemplate(template) {
    askConfirm({
      title: 'Eliminar plantilla',
      message: `¿Seguro que deseas eliminar la plantilla "${template.name}"?`,
      onConfirm: async () => {
        setConfirmState(null);
        try {
          setErrorMessage('');
          await apiClient.deleteTemplate(template.id);
          await loadTemplates();
        } catch (error) {
          setErrorMessage(error.message || 'No se pudo eliminar la plantilla.');
        }
      },
    });
  }

  async function handleSaveEventAsTemplate(eventObj) {
    try {
      setErrorMessage('');
      const start = new Date(eventObj.startAt);
      const end = new Date(eventObj.endAt);
      const pad = (n) => String(n).padStart(2, '0');
      await apiClient.createTemplate({
        name: eventObj.title,
        calendarId: eventObj.calendarId,
        title: eventObj.title,
        description: eventObj.description || null,
        location: eventObj.location || null,
        assignees: eventObj.assignees || [],
        assigneeGroupIds: getAssigneeGroupIds(eventObj),
        isAllDay: Boolean(eventObj.isAllDay),
        defaultStartTime: `${pad(start.getHours())}:${pad(start.getMinutes())}`,
        defaultEndTime: `${pad(end.getHours())}:${pad(end.getMinutes())}`,
        subEvents: eventObj.subEvents || [],
      });
      await loadTemplates();
      setActiveEvent(null);
      setActiveTab('templates');
    } catch (error) {
      setErrorMessage(error.message || 'No se pudo guardar como plantilla.');
    }
  }

  async function handleCreateLocation(name) {
    const { location } = await apiClient.createLocation(name);
    await loadLocations();
    return location;
  }

  async function handleCreateGroup(payload) {
    await apiClient.createPersonGroup(payload);
    await Promise.all([loadPersonGroups(), loadPersonRoles()]);
  }

  async function refreshGroupAssignments() {
    await Promise.all([loadPersonGroups(), loadPersonRoles(), loadEvents(), loadTemplates()]);
    if (activeEvent) {
      await loadEventDetail(activeEvent.id);
    }
  }

  async function handleUpdateGroup(id, payload) {
    await apiClient.updatePersonGroup(id, payload);
    await refreshGroupAssignments();
  }

  async function handleCreatePersonRole(payload) {
    await apiClient.createPersonRole(payload);
    await loadPersonRoles();
  }

  async function handleUpdatePersonRole(id, payload) {
    await apiClient.updatePersonRole(id, payload);
    await Promise.all([loadPersonRoles(), loadPeople(), loadPersonGroups()]);
  }

  function handleDeletePersonRole(role) {
    askConfirm({
      title: 'Eliminar rol de persona',
      message: `¿Seguro que deseas eliminar el rol "${role.name}"? Se quitará de las personas y grupos que lo tengan asignado.`,
      onConfirm: async () => {
        setConfirmState(null);
        try {
          setErrorMessage('');
          await apiClient.deletePersonRole(role.id);
          await Promise.all([loadPersonRoles(), loadPeople(), loadPersonGroups()]);
        } catch (error) {
          setErrorMessage(error.message || 'No se pudo eliminar el rol de persona.');
        }
      },
    });
  }

  function handleDeleteGroup(group) {
    askConfirm({
      title: 'Eliminar grupo',
      message: `¿Seguro que deseas eliminar el grupo "${group.name}"? Se quitará como encargado de los eventos y plantillas que lo usen.`,
      onConfirm: async () => {
        setConfirmState(null);
        try {
          setErrorMessage('');
          await apiClient.deletePersonGroup(group.id);
          await refreshGroupAssignments();
        } catch (error) {
          setErrorMessage(error.message || 'No se pudo eliminar el grupo.');
        }
      },
    });
  }

  const timeFormat = theme.timeFormat || '12h';

  return (
    <div className="min-h-dvh bg-slate-50 pb-28 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          {activeEvent ? (
            <button
              type="button"
              onClick={() => setActiveEvent(null)}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl pr-3 text-sm font-semibold text-slate-800 hover:text-slate-950 dark:text-slate-200"
            >
              <ChevronLeftIcon />
              Volver a la agenda
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <BrandLogo className="h-9 w-9 shrink-0" />
              <div>
                <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  CronoApp
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {authState.user
                    ? `@${authState.user.username} · ${authState.user.roleName}`
                    : 'Cronogramas de la iglesia'}
                </p>
              </div>
            </div>
          )}

          {!activeEvent ? (
            <div className="flex items-center gap-2">
              {authState.authRequired ? (
                authState.isAuthenticated ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="Cerrar sesión"
                    title="Cerrar sesión"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <LogoutIcon className="h-5 w-5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsLoginOpen(true)}
                    className="bg-primary min-h-[36px] rounded-xl px-3 text-xs font-semibold text-white"
                  >
                    Ingresar
                  </button>
                )
              ) : null}

              {activeTab === 'agenda' ? (
                <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setViewMode('day')}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
                      viewMode === 'day'
                        ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Día
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('month')}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
                      viewMode === 'month'
                        ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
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
          <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
            {errorMessage}
          </div>
        ) : null}

        {activeEvent ? (
          <section aria-label="Detalle del evento" className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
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
                        onClick={() => handleSaveEventAsTemplate(activeEvent)}
                        aria-label="Guardar como plantilla"
                        title="Guardar como plantilla"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        <TemplateIcon className="h-4 w-4" />
                      </button>
                    ) : null}
                    {canWriteEvents ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEvent(activeEvent);
                          setIsEventFormOpen(true);
                        }}
                        aria-label="Editar evento"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        <EditIcon />
                      </button>
                    ) : null}
                    {canDeleteEvents ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(activeEvent)}
                        aria-label="Eliminar evento"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50"
                      >
                        <TrashIcon />
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <h2 className="mt-3 text-xl font-bold text-slate-900 dark:text-slate-100">
                {activeEvent.title}
              </h2>

              <div className="mt-2.5 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                <p className="flex items-center gap-2">
                  <ClockIcon className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>
                    {formatDayHeading(new Date(activeEvent.startAt))} ·{' '}
                    {formatTimeRange(
                      activeEvent.startAt,
                      activeEvent.endAt,
                      activeEvent.isAllDay,
                      timeFormat,
                    )}
                  </span>
                </p>

                {getAssigneeDisplayList(activeEvent).length > 0 ? (
                  <p className="flex items-center gap-2">
                    <UsersIcon className="h-4 w-4 shrink-0 text-slate-400" />
                    <span>{getAssigneeDisplayList(activeEvent).join(', ')}</span>
                  </p>
                ) : null}

                {activeEvent.location ? (
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Lugar: {activeEvent.location}
                  </p>
                ) : null}
              </div>

              {activeEvent.description ? (
                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {activeEvent.description}
                </p>
              ) : null}
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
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
                    className="bg-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-white"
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
                  timeFormat={timeFormat}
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
        ) : activeTab === 'people' && canViewPeople ? (
          <PeopleSection
            people={people}
            groups={personGroups}
            personRoles={personRoles}
            roles={roles}
            canWrite={canWritePeople}
            canDelete={canDeletePeople}
            canManageUsers={canManageUsers}
            onCreatePerson={async (payload) => {
              await apiClient.createPerson(payload);
              await Promise.all([loadPeople(), loadPersonRoles()]);
            }}
            onUpdatePerson={async (id, payload) => {
              await apiClient.updatePerson(id, payload);
              await Promise.all([loadPeople(), loadPersonGroups(), loadPersonRoles()]);
            }}
            onDeletePerson={handleDeletePerson}
            onConvertToUser={async (personId, payload) => {
              await apiClient.convertPersonToUser(personId, payload);
              await Promise.all([loadPeople(), loadUsersAndRoles()]);
            }}
            onCreateGroup={handleCreateGroup}
            onUpdateGroup={handleUpdateGroup}
            onDeleteGroup={handleDeleteGroup}
            onCreatePersonRole={handleCreatePersonRole}
            onUpdatePersonRole={handleUpdatePersonRole}
            onDeletePersonRole={handleDeletePersonRole}
          />
        ) : activeTab === 'templates' ? (
          <TemplatesSection
            templates={templates}
            calendars={calendars}
            people={people}
            users={users}
            groups={personGroups}
            locations={locations}
            timeFormat={timeFormat}
            canWrite={canWriteEvents}
            canDelete={canDeleteEvents}
            onCreateTemplate={async (payload) => {
              await apiClient.createTemplate(payload);
              await loadTemplates();
            }}
            onUpdateTemplate={async (id, payload) => {
              const { template } = await apiClient.updateTemplate(id, payload);
              await loadTemplates();
              return template;
            }}
            onDeleteTemplate={handleDeleteTemplate}
            onApplyTemplate={async (templateId, payload) => {
              const { event } = await apiClient.applyTemplate(templateId, payload);
              await loadEvents();
              setSelectedDate(new Date(event.startAt));
              setActiveTab('agenda');
            }}
            onCreateLocation={handleCreateLocation}
          />
        ) : activeTab === 'settings' ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Ajustes</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Personaliza la apariencia de CronoApp y gestiona la configuración del sistema.
              </p>
            </div>

            {canManageUsers ? (
              <div
                role="group"
                aria-label="Secciones de ajustes"
                className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800"
              >
                <button
                  type="button"
                  aria-pressed={settingsTab === 'appearance'}
                  onClick={() => setSettingsTab('appearance')}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                    settingsTab === 'appearance'
                      ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <SunIcon className="h-4 w-4" />
                  Apariencia
                </button>
                <button
                  type="button"
                  aria-pressed={settingsTab === 'users'}
                  onClick={() => setSettingsTab('users')}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                    settingsTab === 'users'
                      ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <ShieldUsersIcon className="h-4 w-4" />
                  Usuarios y roles
                </button>
              </div>
            ) : null}

            {settingsTab === 'users' && canManageUsers ? (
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
              <SettingsSection theme={theme} onChangeTheme={setTheme} />
            )}
          </div>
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

            {isFullCalendarOpen ? (
              <MonthCalendarGrid
                selectedDate={selectedDate}
                events={events}
                onSelectDate={setSelectedDate}
                onShiftMonth={handleShiftMonth}
                onGoToday={() => setSelectedDate(new Date())}
                onToggleCompact={() => setIsFullCalendarOpen(false)}
              />
            ) : (
              <WeekStrip
                selectedDate={selectedDate}
                eventDateKeys={eventDateKeys}
                onSelectDate={setSelectedDate}
                onShiftWeek={handleShiftWeek}
                onGoToday={() => setSelectedDate(new Date())}
                onExpandFullCalendar={() => setIsFullCalendarOpen(true)}
              />
            )}

            <section aria-label="Lista de eventos">
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  {viewMode === 'day'
                    ? formatDayHeading(selectedDate)
                    : 'Todos los eventos del mes'}
                </h2>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {visibleEvents.length}{' '}
                  {visibleEvents.length === 1 ? 'actividad' : 'actividades'}
                </span>
              </div>

              {isLoading ? (
                <p className="py-10 text-center text-sm text-slate-500">Cargando actividades...</p>
              ) : visibleEvents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center dark:border-slate-700 dark:bg-slate-900">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    No hay actividades programadas
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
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
                        className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition hover:border-slate-300 active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                      >
                        <span
                          className="h-12 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.calendarColor || '#2563EB' }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                              {item.calendarName}
                            </span>
                            <span className="text-xs text-slate-300 dark:text-slate-600">•</span>
                            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                              {formatTimeRange(item.startAt, item.endAt, item.isAllDay, timeFormat)}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-base font-bold text-slate-900 dark:text-slate-100">
                            {item.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            {getAssigneeDisplayList(item).length > 0 ? (
                              <span className="truncate">
                                {getAssigneeDisplayList(item).join(', ')}
                              </span>
                            ) : null}
                            {item.subEventCount > 0 ? (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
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
          className="bg-primary fixed right-5 bottom-20 z-30 inline-flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg transition active:scale-95"
        >
          <PlusIcon className="h-6 w-6" />
        </button>
      ) : null}

      {!activeEvent ? (
        <nav
          aria-label="Navegación principal"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95"
        >
          <div className="mx-auto flex max-w-2xl items-center justify-around px-2 py-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('agenda')}
              className={`flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition ${
                activeTab === 'agenda'
                  ? 'text-primary bg-primary-soft'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <AgendaIcon className="h-5 w-5" />
              <span>Agenda</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('templates')}
              className={`flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition ${
                activeTab === 'templates'
                  ? 'text-primary bg-primary-soft'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <TemplateIcon className="h-5 w-5" />
              <span>Plantillas</span>
            </button>

            {canViewPeople ? (
              <button
                type="button"
                onClick={() => setActiveTab('people')}
                className={`flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition ${
                  activeTab === 'people'
                    ? 'text-primary bg-primary-soft'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <UsersIcon className="h-5 w-5" />
                <span>Personas</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition ${
                activeTab === 'settings'
                  ? 'text-primary bg-primary-soft'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <SettingsIcon className="h-5 w-5" />
              <span>Ajustes</span>
            </button>
          </div>
        </nav>
      ) : null}

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel || 'Eliminar'}
        onConfirm={() => confirmState?.onConfirm?.()}
        onCancel={() => setConfirmState(null)}
      />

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
        onUpdateCalendar={handleUpdateCalendar}
        onDeleteCalendar={handleDeleteCalendar}
      />

      <EventFormSheet
        isOpen={isEventFormOpen}
        calendars={calendars}
        templates={templates}
        people={people}
        users={users}
        groups={personGroups}
        locations={locations}
        timeFormat={timeFormat}
        initialEvent={editingEvent}
        defaultDate={selectedDate}
        onClose={() => {
          setIsEventFormOpen(false);
          setEditingEvent(null);
        }}
        onSubmit={handleSaveEvent}
        onCreateLocation={handleCreateLocation}
      />

      <SubEventFormSheet
        isOpen={isSubEventFormOpen}
        people={people}
        users={users}
        timeFormat={timeFormat}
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
