-- Keep only the Administrador system role by default

DELETE FROM roles
WHERE slug IN ('coordinator', 'editor', 'viewer')
  AND is_system = TRUE
  AND NOT EXISTS (SELECT 1 FROM users WHERE users.role_id = roles.id);
