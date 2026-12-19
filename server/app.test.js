import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from './app.js';
import { closePool } from './config/database.js';

const app = buildApp();

test.after(async () => {
  await app.close();
  await closePool();
});

test('GET /api/health returns 200 ok with security headers', async () => {
  const response = await app.inject({
    method: 'GET',
    url: '/api/health',
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.headers['x-content-type-options'], 'nosniff');
  assert.equal(response.headers['x-frame-options'], 'DENY');

  const body = response.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.service, 'cronoapp-api');
  assert.ok(body.timestamp);
});

test('CRUD calendars, events, and recursive sub-events with cycle protection', async () => {
  // 1. List initial calendars
  const listCalRes = await app.inject({ method: 'GET', url: '/api/calendars' });
  assert.equal(listCalRes.statusCode, 200);
  const initialCalendars = listCalRes.json().calendars;
  assert.ok(initialCalendars.length >= 4);

  // 2. Create a custom calendar
  const createCalRes = await app.inject({
    method: 'POST',
    url: '/api/calendars',
    payload: {
      name: 'Ministerio Juvenil Test',
      color: '#EC4899',
      description: 'Calendario temporal de prueba',
    },
  });
  assert.equal(createCalRes.statusCode, 201);
  const calendar = createCalRes.json().calendar;
  assert.equal(calendar.name, 'Ministerio Juvenil Test');

  // 3. Create an event in that calendar
  const createEventRes = await app.inject({
    method: 'POST',
    url: '/api/events',
    payload: {
      calendarId: calendar.id,
      title: 'Retiro Juvenil Test',
      location: 'Campamento Central',
      assignees: ['Líder Ana', 'Líder Pedro'],
      isAllDay: false,
      startAt: '2026-12-20T09:00:00.000Z',
      endAt: '2026-12-20T17:00:00.000Z',
    },
  });
  assert.equal(createEventRes.statusCode, 201);
  const event = createEventRes.json().event;
  assert.equal(event.assignees.length, 2);

  // 4. Create root sub-event and nested child sub-event
  const rootSubRes = await app.inject({
    method: 'POST',
    url: `/api/events/${event.id}/sub-events`,
    payload: {
      title: 'Bloque Mañana',
      scheduledTime: '09:00',
      assignees: ['Líder Ana'],
      comments: 'Apertura general',
    },
  });
  assert.equal(rootSubRes.statusCode, 201);
  const rootSub = rootSubRes.json().subEvent;

  const childSubRes = await app.inject({
    method: 'POST',
    url: `/api/events/${event.id}/sub-events`,
    payload: {
      parentSubEventId: rootSub.id,
      title: 'Dinámica de bienvenida',
      minuteOffset: 15,
      durationMinutes: 20,
      assignees: ['Líder Pedro'],
      comments: 'Preparar tarjetas',
    },
  });
  assert.equal(childSubRes.statusCode, 201);
  const childSub = childSubRes.json().subEvent;

  // 5. Anti-cycle check: cannot move rootSub inside its own child
  const cycleRes = await app.inject({
    method: 'PATCH',
    url: `/api/sub-events/${rootSub.id}`,
    payload: { parentSubEventId: childSub.id },
  });
  assert.equal(cycleRes.statusCode, 400);

  // 6. Fetch event with full recursive tree
  const detailRes = await app.inject({
    method: 'GET',
    url: `/api/events/${event.id}`,
  });
  assert.equal(detailRes.statusCode, 200);
  const detail = detailRes.json().event;
  assert.equal(detail.subEvents.length, 1);
  assert.equal(detail.subEvents[0].children.length, 1);
  assert.equal(detail.subEvents[0].children[0].title, 'Dinámica de bienvenida');

  // 7. Reorder endpoint
  const reorderRes = await app.inject({
    method: 'PATCH',
    url: `/api/events/${event.id}/sub-events/reorder`,
    payload: {
      parentSubEventId: null,
      orderedIds: [rootSub.id],
    },
  });
  assert.equal(reorderRes.statusCode, 200);

  // 8. Cleanup: delete event (cascades sub-events) and delete test calendar
  const delEventRes = await app.inject({ method: 'DELETE', url: `/api/events/${event.id}` });
  assert.equal(delEventRes.statusCode, 200);

  const delCalRes = await app.inject({ method: 'DELETE', url: `/api/calendars/${calendar.id}` });
  assert.equal(delCalRes.statusCode, 200);
  assert.equal(delCalRes.json().mode, 'deleted');
});

test('Username+password auth, people directory, person-to-user conversion, and RBAC', async () => {
  const prevPassword = process.env.ADMIN_PASSWORD;
  const prevSecret = process.env.AUTH_SECRET;
  process.env.ADMIN_PASSWORD = 'super-secret-password';
  process.env.AUTH_SECRET = 'test-hmac-secret-key';

  let createdPersonId = null;
  let createdUserId = null;
  let createdRoleId = null;

  try {
    const unauthRes = await app.inject({
      method: 'POST',
      url: '/api/calendars',
      payload: { name: 'Unauthorized Calendar' },
    });
    assert.equal(unauthRes.statusCode, 401);

    // Login as bootstrap admin
    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'admin', password: 'super-secret-password' },
    });
    assert.equal(loginRes.statusCode, 200);
    const adminCookie = String(loginRes.headers['set-cookie']).split(';')[0];
    assert.ok(adminCookie.includes('cronoapp_session='));

    // Create a temporary read-only role for RBAC test
    const createRoleRes = await app.inject({
      method: 'POST',
      url: '/api/roles',
      headers: { cookie: adminCookie },
      payload: {
        name: 'Lector Test',
        permissions: ['calendars:read', 'events:read'],
      },
    });
    assert.equal(createRoleRes.statusCode, 201);
    const viewerRole = createRoleRes.json().role;
    createdRoleId = viewerRole.id;

    // Create a person without documentNumber
    const personRes = await app.inject({
      method: 'POST',
      url: '/api/people',
      headers: { cookie: adminCookie },
      payload: { fullName: 'Hno. Samuel Prueba', phone: '3001234567' },
    });
    assert.equal(personRes.statusCode, 201);
    createdPersonId = personRes.json().person.id;

    // Converting without documentNumber MUST fail with 400
    const failConvertRes = await app.inject({
      method: 'POST',
      url: `/api/people/${createdPersonId}/convert-to-user`,
      headers: { cookie: adminCookie },
      payload: {
        username: 'samuel_test_user',
        password: 'user-pass-123',
        roleId: viewerRole.id,
      },
    });
    assert.equal(failConvertRes.statusCode, 400);

    // Converting WITH documentNumber succeeds
    const convertRes = await app.inject({
      method: 'POST',
      url: `/api/people/${createdPersonId}/convert-to-user`,
      headers: { cookie: adminCookie },
      payload: {
        username: 'samuel_test_user',
        password: 'user-pass-123',
        roleId: viewerRole.id,
        documentNumber: 'DOC-TEST-998877',
      },
    });
    assert.equal(convertRes.statusCode, 201);
    createdUserId = convertRes.json().user.id;

    // New viewer user can login, but gets 403 when trying to create a calendar
    const viewerLoginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'samuel_test_user', password: 'user-pass-123' },
    });
    assert.equal(viewerLoginRes.statusCode, 200);
    const viewerCookie = String(viewerLoginRes.headers['set-cookie']).split(';')[0];

    const forbiddenRes = await app.inject({
      method: 'POST',
      url: '/api/calendars',
      headers: { cookie: viewerCookie },
      payload: { name: 'Forbidden Calendar' },
    });
    assert.equal(forbiddenRes.statusCode, 403);
  } finally {
    if (createdUserId) {
      const loginRes = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username: 'admin', password: 'super-secret-password' },
      });
      const adminCookie = String(loginRes.headers['set-cookie']).split(';')[0];
      await app.inject({
        method: 'DELETE',
        url: `/api/users/${createdUserId}`,
        headers: { cookie: adminCookie },
      });
    }
    if (createdPersonId) {
      const loginRes = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username: 'admin', password: 'super-secret-password' },
      });
      const adminCookie = String(loginRes.headers['set-cookie']).split(';')[0];
      await app.inject({
        method: 'DELETE',
        url: `/api/people/${createdPersonId}`,
        headers: { cookie: adminCookie },
      });
    }
    if (createdRoleId) {
      const loginRes = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username: 'admin', password: 'super-secret-password' },
      });
      const adminCookie = String(loginRes.headers['set-cookie']).split(';')[0];
      await app.inject({
        method: 'DELETE',
        url: `/api/roles/${createdRoleId}`,
        headers: { cookie: adminCookie },
      });
    }
    if (prevPassword === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = prevPassword;
    if (prevSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = prevSecret;
  }
});
