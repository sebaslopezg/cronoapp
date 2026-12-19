async function request(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Error al comunicarse con el servidor');
  }
  return data;
}

export const apiClient = {
  getSession() {
    return request('/api/auth/session');
  },
  login(password) {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },
  logout() {
    return request('/api/auth/logout', {
      method: 'POST',
    });
  },
  getCalendars() {
    return request('/api/calendars');
  },
  createCalendar(payload) {
    return request('/api/calendars', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateCalendar(id, payload) {
    return request(`/api/calendars/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteCalendar(id) {
    return request(`/api/calendars/${id}`, {
      method: 'DELETE',
    });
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
    return request('/api/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateEvent(id, payload) {
    return request(`/api/events/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteEvent(id) {
    return request(`/api/events/${id}`, {
      method: 'DELETE',
    });
  },
  createSubEvent(eventId, payload) {
    return request(`/api/events/${eventId}/sub-events`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateSubEvent(id, payload) {
    return request(`/api/sub-events/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  reorderSubEvents(eventId, payload) {
    return request(`/api/events/${eventId}/sub-events/reorder`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteSubEvent(id) {
    return request(`/api/sub-events/${id}`, {
      method: 'DELETE',
    });
  },
};
