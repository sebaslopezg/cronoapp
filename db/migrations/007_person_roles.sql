-- Person roles with colors, assignable to individual people and person groups (many-to-many)

CREATE TABLE IF NOT EXISTS person_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(80) NOT NULL,
  color VARCHAR(20) NOT NULL DEFAULT '#2563EB',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_person_roles_name_unique
  ON person_roles (LOWER(name));

CREATE TABLE IF NOT EXISTS person_role_assignments (
  person_id UUID NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES person_roles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (person_id, role_id)
);

CREATE INDEX IF NOT EXISTS idx_person_role_assignments_role
  ON person_role_assignments (role_id);

CREATE TABLE IF NOT EXISTS person_group_roles (
  group_id UUID NOT NULL REFERENCES person_groups(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES person_roles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (group_id, role_id)
);

CREATE INDEX IF NOT EXISTS idx_person_group_roles_role
  ON person_group_roles (role_id);

DROP TRIGGER IF EXISTS trg_person_roles_updated_at ON person_roles;
CREATE TRIGGER trg_person_roles_updated_at
  BEFORE UPDATE ON person_roles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();
