-- Review existing schema names before applying this migration.
CREATE TABLE IF NOT EXISTS moderation_roles (
  id BIGSERIAL PRIMARY KEY,
  role_key TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS moderation_permissions (
  id BIGSERIAL PRIMARY KEY,
  permission_key TEXT UNIQUE NOT NULL,
  description TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS moderator_assignments (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL,
  role_id BIGINT NOT NULL REFERENCES moderation_roles(id),
  scope_type TEXT NOT NULL DEFAULT 'global',
  scope_id TEXT,
  granted_by BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS moderation_audit_log (
  id BIGSERIAL PRIMARY KEY,
  actor_user_id BIGINT NOT NULL,
  action_key TEXT NOT NULL,
  target_user_id BIGINT,
  reason TEXT NOT NULL,
  scope_type TEXT NOT NULL DEFAULT 'global',
  scope_id TEXT,
  result TEXT NOT NULL DEFAULT 'recorded',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS moderation_audit_actor_idx ON moderation_audit_log(actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS moderation_audit_target_idx ON moderation_audit_log(target_user_id, created_at DESC);
INSERT INTO moderation_roles(role_key,display_name) VALUES
('global_moderator','Global Moderator'),
('rpg_moderator','RPG Moderator'),
('website_moderator','Website Moderator'),
('support_moderator','Support Moderator'),
('event_moderator','Event Moderator')
ON CONFLICT(role_key) DO NOTHING;
