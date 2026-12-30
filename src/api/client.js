async function request(url, options = {}) {
  const headers = { ...options.headers };
  if (options.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Error al comunicarse con el servidor');
    error.status = response.status;
    throw error;
  }
  return data;
}

export const apiClient = {
  getSession() {
    return request('/api/auth/session');
  },
  login(username, password) {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },
  logout() {
    return request('/api/auth/logout', { method: 'POST' });
  },
  getCalendars() {
    return request('/api/calendars');
  },
  createCalendar(payload) {
    return request('/api/calendars', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateCalendar(id, payload) {
    return request(`/api/calendars/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  deleteCalendar(id) {
    return request(`/api/calendars/${id}`, { method: 'DELETE' });
  },
  getEvents({ from, to, calendarIds } = {}) {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (calendarIds && calendarIds.length > 0) {
      params.set('calendarIds', calendarIds.join(','));
    }
    const query = params.toString();
    return request(`/api/events${query ? `?${query}` : ''}`);
  },
  getEventDetail(id) {
    return request(`/api/events/${id}`);
  },
  createEvent(payload) {
    return request('/api/events', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateEvent(id, payload) {
    return request(`/api/events/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  deleteEvent(id) {
    return request(`/api/events/${id}`, { method: 'DELETE' });
  },
  createSubEvent(eventId, payload) {
    return request(`/api/events/${eventId}/sub-events`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateSubEvent(id, payload) {
    return request(`/api/sub-events/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  reorderSubEvents(eventId, payload) {
    return request(`/api/events/${eventId}/sub-events/reorder`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteSubEvent(id) {
    return request(`/api/sub-events/${id}`, { method: 'DELETE' });
  },
  getPeople() {
    return request('/api/people');
  },
  createPerson(payload) {
    return request('/api/people', { method: 'POST', body: JSON.stringify(payload) });
  },
  updatePerson(id, payload) {
    return request(`/api/people/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  deletePerson(id) {
    return request(`/api/people/${id}`, { method: 'DELETE' });
  },
  convertPersonToUser(personId, payload) {
    return request(`/api/people/${personId}/convert-to-user`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getPersonGroups() {
    return request('/api/person-groups');
  },
  createPersonGroup(payload) {
    return request('/api/person-groups', { method: 'POST', body: JSON.stringify(payload) });
  },
  updatePersonGroup(id, payload) {
    return request(`/api/person-groups/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  deletePersonGroup(id) {
    return request(`/api/person-groups/${id}`, { method: 'DELETE' });
  },
  getPersonRoles() {
    return request('/api/person-roles');
  },
  createPersonRole(payload) {
    return request('/api/person-roles', { method: 'POST', body: JSON.stringify(payload) });
  },
  updatePersonRole(id, payload) {
    return request(`/api/person-roles/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  deletePersonRole(id) {
    return request(`/api/person-roles/${id}`, { method: 'DELETE' });
  },
  getRoles() {
    return request('/api/roles');
  },
  createRole(payload) {
    return request('/api/roles', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateRole(id, payload) {
    return request(`/api/roles/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  deleteRole(id) {
    return request(`/api/roles/${id}`, { method: 'DELETE' });
  },
  getUsers() {
    return request('/api/users');
  },
  createUser(payload) {
    return request('/api/users', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateUser(id, payload) {
    return request(`/api/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  deleteUser(id) {
    return request(`/api/users/${id}`, { method: 'DELETE' });
  },
  getLocations() {
    return request('/api/locations');
  },
  createLocation(name) {
    return request('/api/locations', { method: 'POST', body: JSON.stringify({ name }) });
  },
  getTemplates() {
    return request('/api/templates');
  },
  createTemplate(payload) {
    return request('/api/templates', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateTemplate(id, payload) {
    return request(`/api/templates/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  deleteTemplate(id) {
    return request(`/api/templates/${id}`, { method: 'DELETE' });
  },
  applyTemplate(id, payload) {
    return request(`/api/templates/${id}/apply`, { method: 'POST', body: JSON.stringify(payload) });
  },
};
