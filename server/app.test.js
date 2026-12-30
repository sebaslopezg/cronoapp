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

test('Person groups CRUD and group assignees on events and templates', async () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const missingGroupId = '00000000-0000-4000-8000-000000000000';
  let calendarId = null;
  let personAId = null;
  let personBId = null;
  let groupId = null;
  let secondGroupId = null;
  let eventId = null;
  let appliedEventId = null;
  let templateId = null;

  try {
    const calRes = await app.inject({
      method: 'POST',
      url: '/api/calendars',
      payload: { name: `Calendario Grupos ${suffix}`, color: '#0EA5E9' },
    });
    assert.equal(calRes.statusCode, 201);
    calendarId = calRes.json().calendar.id;

    const personARes = await app.inject({
      method: 'POST',
      url: '/api/people',
      payload: { fullName: `Persona Grupo A ${suffix}` },
    });
    assert.equal(personARes.statusCode, 201);
    personAId = personARes.json().person.id;

    const personBRes = await app.inject({
      method: 'POST',
      url: '/api/people',
      payload: { fullName: `Persona Grupo B ${suffix}` },
    });
    assert.equal(personBRes.statusCode, 201);
    personBId = personBRes.json().person.id;

    // Create group with one member
    const createGroupRes = await app.inject({
      method: 'POST',
      url: '/api/person-groups',
      payload: {
        name: `Grupo Prueba ${suffix}`,
        description: 'Grupo temporal de prueba',
        personIds: [personAId],
      },
    });
    assert.equal(createGroupRes.statusCode, 201);
    const group = createGroupRes.json().group;
    groupId = group.id;
    assert.equal(group.memberCount, 1);
    assert.equal(group.members[0].id, personAId);

    // Duplicate name (case-insensitive) is rejected
    const duplicateRes = await app.inject({
      method: 'POST',
      url: '/api/person-groups',
      payload: { name: `grupo prueba ${suffix}` },
    });
    assert.equal(duplicateRes.statusCode, 409);

    // Update group name and add a second member
    const patchGroupRes = await app.inject({
      method: 'PATCH',
      url: `/api/person-groups/${groupId}`,
      payload: { name: `Grupo Prueba Editado ${suffix}`, personIds: [personAId, personBId] },
    });
    assert.equal(patchGroupRes.statusCode, 200);
    const patchedGroup = patchGroupRes.json().group;
    assert.equal(patchedGroup.memberCount, 2);
    assert.equal(patchedGroup.name, `Grupo Prueba Editado ${suffix}`);

    // Create a second group for the delete-cleanup assertion
    const secondGroupRes = await app.inject({
      method: 'POST',
      url: '/api/person-groups',
      payload: { name: `Grupo Secundario ${suffix}`, personIds: [] },
    });
    assert.equal(secondGroupRes.statusCode, 201);
    secondGroupId = secondGroupRes.json().group.id;

    // Invalid assignee group is rejected on event creation
    const invalidEventRes = await app.inject({
      method: 'POST',
      url: '/api/events',
      payload: {
        calendarId,
        title: 'Evento con grupo inválido',
        assigneeGroupIds: [missingGroupId],
        startAt: '2026-12-21T09:00:00.000Z',
        endAt: '2026-12-21T10:00:00.000Z',
      },
    });
    assert.equal(invalidEventRes.statusCode, 400);

    // Create event with a person and a group as assignees
    const createEventRes = await app.inject({
      method: 'POST',
      url: '/api/events',
      payload: {
        calendarId,
        title: 'Evento con grupo',
        assignees: ['Líder Ana'],
        assigneeGroupIds: [groupId],
        startAt: '2026-12-21T09:00:00.000Z',
        endAt: '2026-12-21T10:00:00.000Z',
      },
    });
    assert.equal(createEventRes.statusCode, 201);
    const createdEvent = createEventRes.json().event;
    eventId = createdEvent.id;
    assert.deepEqual(createdEvent.assigneeGroupIds, [groupId]);
    assert.equal(createdEvent.assigneeGroups[0].id, groupId);
    assert.equal(createdEvent.assigneeGroups[0].name, `Grupo Prueba Editado ${suffix}`);

    // Event list and detail include resolved group info
    const listRes = await app.inject({ method: 'GET', url: '/api/events' });
    assert.equal(listRes.statusCode, 200);
    const listedEvent = listRes.json().events.find((item) => item.id === eventId);
    assert.ok(listedEvent);
    assert.equal(listedEvent.assigneeGroups[0].name, `Grupo Prueba Editado ${suffix}`);

    const detailRes = await app.inject({ method: 'GET', url: `/api/events/${eventId}` });
    assert.equal(detailRes.statusCode, 200);
    assert.equal(detailRes.json().event.assigneeGroups[0].id, groupId);

    // PATCH event assignee groups
    const patchEventRes = await app.inject({
      method: 'PATCH',
      url: `/api/events/${eventId}`,
      payload: { assigneeGroupIds: [groupId, secondGroupId] },
    });
    assert.equal(patchEventRes.statusCode, 200);
    assert.equal(patchEventRes.json().event.assigneeGroups.length, 2);

    // Create template with a group assignee
    const createTemplateRes = await app.inject({
      method: 'POST',
      url: '/api/templates',
      payload: {
        name: `Plantilla Grupo ${suffix}`,
        calendarId,
        title: 'Evento desde plantilla con grupo',
        assignees: ['Líder Pedro'],
        assigneeGroupIds: [groupId],
        defaultStartTime: '09:00',
        defaultEndTime: '10:00',
      },
    });
    assert.equal(createTemplateRes.statusCode, 201);
    const template = createTemplateRes.json().template;
    templateId = template.id;
    assert.deepEqual(template.assigneeGroupIds, [groupId]);
    assert.equal(template.assigneeGroups[0].id, groupId);

    // Apply template: event copies the group assignee
    const applyRes = await app.inject({
      method: 'POST',
      url: `/api/templates/${templateId}/apply`,
      payload: { date: '2026-12-22' },
    });
    assert.equal(applyRes.statusCode, 201);
    const appliedEvent = applyRes.json().event;
    appliedEventId = appliedEvent.id;
    assert.deepEqual(appliedEvent.assigneeGroupIds, [groupId]);
    assert.equal(appliedEvent.assigneeGroups[0].id, groupId);

    // Deleting a group removes it from events and templates using it
    const deleteGroupRes = await app.inject({
      method: 'DELETE',
      url: `/api/person-groups/${secondGroupId}`,
    });
    assert.equal(deleteGroupRes.statusCode, 200);
    secondGroupId = null;

    const deleteMainGroupRes = await app.inject({
      method: 'DELETE',
      url: `/api/person-groups/${groupId}`,
    });
    assert.equal(deleteMainGroupRes.statusCode, 200);
    groupId = null;

    const detailAfterRes = await app.inject({ method: 'GET', url: `/api/events/${eventId}` });
    assert.equal(detailAfterRes.statusCode, 200);
    assert.deepEqual(detailAfterRes.json().event.assigneeGroupIds, []);
    assert.deepEqual(detailAfterRes.json().event.assigneeGroups, []);

    const templatesAfterRes = await app.inject({ method: 'GET', url: '/api/templates' });
    assert.equal(templatesAfterRes.statusCode, 200);
    const templateAfter = templatesAfterRes.json().templates.find((item) => item.id === templateId);
    assert.deepEqual(templateAfter.assigneeGroupIds, []);
    assert.deepEqual(templateAfter.assigneeGroups, []);
  } finally {
    if (templateId) {
      await app.inject({ method: 'DELETE', url: `/api/templates/${templateId}` });
    }
    if (appliedEventId) {
      await app.inject({ method: 'DELETE', url: `/api/events/${appliedEventId}` });
    }
    if (eventId) {
      await app.inject({ method: 'DELETE', url: `/api/events/${eventId}` });
    }
    if (groupId) {
      await app.inject({ method: 'DELETE', url: `/api/person-groups/${groupId}` });
    }
    if (secondGroupId) {
      await app.inject({ method: 'DELETE', url: `/api/person-groups/${secondGroupId}` });
    }
    if (personAId) {
      await app.inject({ method: 'DELETE', url: `/api/people/${personAId}` });
    }
    if (personBId) {
      await app.inject({ method: 'DELETE', url: `/api/people/${personBId}` });
    }
    if (calendarId) {
      await app.inject({ method: 'DELETE', url: `/api/calendars/${calendarId}` });
    }
  }
});

test('Calendar updates, person roles CRUD, and role assignments on people and groups', async () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const missingRoleId = '00000000-0000-4000-8000-000000000000';
  let calendarId = null;
  let personId = null;
  let groupId = null;
  let roleAId = null;
  let roleBId = null;

  try {
    // Calendar update (name, description, color)
    const calRes = await app.inject({
      method: 'POST',
      url: '/api/calendars',
      payload: { name: `Calendario Editable ${suffix}`, color: '#2563EB', description: 'Inicial' },
    });
    assert.equal(calRes.statusCode, 201);
    calendarId = calRes.json().calendar.id;

    const patchedCalRes = await app.inject({
      method: 'PATCH',
      url: `/api/calendars/${calendarId}`,
      payload: {
        name: `Calendario Editado ${suffix}`,
        description: 'Descripción actualizada',
        color: '#DB2777',
      },
    });
    assert.equal(patchedCalRes.statusCode, 200);
    const patchedCalendar = patchedCalRes.json().calendar;
    assert.equal(patchedCalendar.name, `Calendario Editado ${suffix}`);
    assert.equal(patchedCalendar.description, 'Descripción actualizada');
    assert.equal(patchedCalendar.color, '#DB2777');

    const calendarsRes = await app.inject({ method: 'GET', url: '/api/calendars' });
    assert.equal(calendarsRes.statusCode, 200);
    const listedCalendar = calendarsRes.json().calendars.find((item) => item.id === calendarId);
    assert.equal(listedCalendar.name, `Calendario Editado ${suffix}`);
    assert.equal(listedCalendar.color, '#DB2777');

    // Person roles CRUD
    const roleARes = await app.inject({
      method: 'POST',
      url: '/api/person-roles',
      payload: { name: `Rol Músico ${suffix}`, color: '#7C3AED' },
    });
    assert.equal(roleARes.statusCode, 201);
    roleAId = roleARes.json().role.id;
    assert.equal(roleARes.json().role.color, '#7C3AED');
    assert.equal(roleARes.json().role.personCount, 0);

    const duplicateRoleRes = await app.inject({
      method: 'POST',
      url: '/api/person-roles',
      payload: { name: `rol músico ${suffix}`, color: '#059669' },
    });
    assert.equal(duplicateRoleRes.statusCode, 409);

    const roleBRes = await app.inject({
      method: 'POST',
      url: '/api/person-roles',
      payload: { name: `Rol Anciano ${suffix}`, color: '#059669' },
    });
    assert.equal(roleBRes.statusCode, 201);
    roleBId = roleBRes.json().role.id;

    const patchRoleRes = await app.inject({
      method: 'PATCH',
      url: `/api/person-roles/${roleBId}`,
      payload: { color: '#D97706' },
    });
    assert.equal(patchRoleRes.statusCode, 200);
    assert.equal(patchRoleRes.json().role.color, '#D97706');

    // Invalid role on person creation
    const invalidPersonRes = await app.inject({
      method: 'POST',
      url: '/api/people',
      payload: { fullName: `Persona Rol Inválido ${suffix}`, roleIds: [missingRoleId] },
    });
    assert.equal(invalidPersonRes.statusCode, 400);

    // Create person with two roles (multiple roles allowed)
    const personRes = await app.inject({
      method: 'POST',
      url: '/api/people',
      payload: {
        fullName: `Persona con Roles ${suffix}`,
        roleIds: [roleAId, roleBId],
      },
    });
    assert.equal(personRes.statusCode, 201);
    const person = personRes.json().person;
    personId = person.id;
    assert.equal(person.roles.length, 2);

    const peopleRes = await app.inject({ method: 'GET', url: '/api/people' });
    assert.equal(peopleRes.statusCode, 200);
    const listedPerson = peopleRes.json().people.find((item) => item.id === personId);
    assert.equal(listedPerson.roles.length, 2);

    // Replace person roles with a single role
    const patchPersonRes = await app.inject({
      method: 'PATCH',
      url: `/api/people/${personId}`,
      payload: { roleIds: [roleAId] },
    });
    assert.equal(patchPersonRes.statusCode, 200);
    assert.equal(patchPersonRes.json().person.roles.length, 1);
    assert.equal(patchPersonRes.json().person.roles[0].id, roleAId);

    // Create group with two roles
    const invalidGroupRes = await app.inject({
      method: 'POST',
      url: '/api/person-groups',
      payload: { name: `Grupo Rol Inválido ${suffix}`, roleIds: [missingRoleId] },
    });
    assert.equal(invalidGroupRes.statusCode, 400);

    const groupRes = await app.inject({
      method: 'POST',
      url: '/api/person-groups',
      payload: {
        name: `Grupo con Roles ${suffix}`,
        personIds: [personId],
        roleIds: [roleAId, roleBId],
      },
    });
    assert.equal(groupRes.statusCode, 201);
    const group = groupRes.json().group;
    groupId = group.id;
    assert.equal(group.roles.length, 2);

    // Replace group roles and verify role counts
    const patchGroupRes = await app.inject({
      method: 'PATCH',
      url: `/api/person-groups/${groupId}`,
      payload: { roleIds: [roleBId] },
    });
    assert.equal(patchGroupRes.statusCode, 200);
    assert.equal(patchGroupRes.json().group.roles.length, 1);
    assert.equal(patchGroupRes.json().group.roles[0].id, roleBId);

    const rolesRes = await app.inject({ method: 'GET', url: '/api/person-roles' });
    assert.equal(rolesRes.statusCode, 200);
    const listedRoleA = rolesRes.json().roles.find((item) => item.id === roleAId);
    const listedRoleB = rolesRes.json().roles.find((item) => item.id === roleBId);
    assert.equal(listedRoleA.personCount, 1);
    assert.equal(listedRoleA.groupCount, 0);
    assert.equal(listedRoleB.personCount, 0);
    assert.equal(listedRoleB.groupCount, 1);

    // Deleting a role removes it from people and groups
    const deleteRoleBRes = await app.inject({
      method: 'DELETE',
      url: `/api/person-roles/${roleBId}`,
    });
    assert.equal(deleteRoleBRes.statusCode, 200);
    roleBId = null;

    const groupsAfterRes = await app.inject({ method: 'GET', url: '/api/person-groups' });
    assert.equal(groupsAfterRes.statusCode, 200);
    const groupAfter = groupsAfterRes.json().groups.find((item) => item.id === groupId);
    assert.deepEqual(groupAfter.roles, []);

    const peopleAfterRes = await app.inject({ method: 'GET', url: '/api/people' });
    const personAfter = peopleAfterRes.json().people.find((item) => item.id === personId);
    assert.equal(personAfter.roles.length, 1);
  } finally {
    if (groupId) {
      await app.inject({ method: 'DELETE', url: `/api/person-groups/${groupId}` });
    }
    if (personId) {
      await app.inject({ method: 'DELETE', url: `/api/people/${personId}` });
    }
    if (roleAId) {
      await app.inject({ method: 'DELETE', url: `/api/person-roles/${roleAId}` });
    }
    if (roleBId) {
      await app.inject({ method: 'DELETE', url: `/api/person-roles/${roleBId}` });
    }
    if (calendarId) {
      await app.inject({ method: 'DELETE', url: `/api/calendars/${calendarId}` });
    }
  }
});
