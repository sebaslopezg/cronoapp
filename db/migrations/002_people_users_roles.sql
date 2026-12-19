-- Phase 5: People directory, Users, and Role-Based Access Control (RBAC)

CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(60) NOT NULL UNIQUE,
  slug VARCHAR(60) NOT NULL UNIQUE,
  description TEXT,
  permissions TEXT[] NOT NULL DEFAULT '{}',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS people (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(40),
  email VARCHAR(160),
  document_number VARCHAR(60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_people_document_number_unique
  ON people (document_number)
  WHERE document_number IS NOT NULL AND document_number <> '';

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(60) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  person_id UUID UNIQUE REFERENCES people(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role_id ON users (role_id);
CREATE INDEX IF NOT EXISTS idx_people_full_name ON people (full_name);

DROP TRIGGER IF EXISTS trg_roles_updated_at ON roles;
CREATE TRIGGER trg_roles_updated_at
  BEFORE UPDATE ON roles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

DROP TRIGGER IF EXISTS trg_people_updated_at ON people;
CREATE TRIGGER trg_people_updated_at
  BEFORE UPDATE ON people
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

-- Seed default system roles
INSERT INTO roles (name, slug, description, permissions, is_system)
VALUES
  (
    'Administrador',
    'admin',
    'Acceso total a calendarios, eventos, personas, usuarios y roles.',
    ARRAY[
      'calendars:read', 'calendars:write', 'calendars:delete',
      'events:read', 'events:write', 'events:delete',
      'sub_events:write', 'sub_events:delete',
      'people:read', 'people:write', 'people:delete',
      'users:manage'
    ],
    TRUE
  ),
  (
    'Coordinador',
    'coordinator',
    'Puede gestionar calendarios, eventos, sub-eventos y personas encargadas.',
    ARRAY[
      'calendars:read', 'calendars:write', 'calendars:delete',
      'events:read', 'events:write', 'events:delete',
      'sub_events:write', 'sub_events:delete',
      'people:read', 'people:write', 'people:delete'
    ],
    TRUE
  ),
  (
    'Editor',
    'editor',
    'Puede crear y editar eventos y sub-eventos, y ver calendarios y personas.',
    ARRAY[
      'calendars:read',
      'events:read', 'events:write',
      'sub_events:write',
      'people:read'
    ],
    TRUE
  ),
  (
    'Lector',
    'viewer',
    'Solo lectura de calendarios y cronogramas.',
    ARRAY[
      'calendars:read',
      'events:read',
      'people:read'
    ],
    TRUE
  )
ON CONFLICT (slug) DO NOTHING;
