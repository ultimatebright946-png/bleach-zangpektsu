-- Adapt user_id type and names to your existing unified Byroxia schema before applying.
CREATE TABLE IF NOT EXISTS rpg_characters (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE,
  character_name VARCHAR(32) NOT NULL,
  origin VARCHAR(24) NOT NULL CHECK (origin IN ('soul_reaper','hollow','arrancar','quincy','fullbringer','visored')),
  level INTEGER NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 125),
  xp BIGINT NOT NULL DEFAULT 0 CHECK (xp >= 0),
  rank VARCHAR(32) NOT NULL DEFAULT 'Academy',
  stats JSONB NOT NULL DEFAULT '{}'::jsonb,
  current_health INTEGER NOT NULL DEFAULT 100,
  current_reiatsu INTEGER NOT NULL DEFAULT 100,
  skill_points INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS rpg_zanpakuto (
  id BIGSERIAL PRIMARY KEY,
  character_id BIGINT NOT NULL REFERENCES rpg_characters(id) ON DELETE CASCADE,
  name VARCHAR(40) NOT NULL,
  spirit VARCHAR(80) NOT NULL,
  element VARCHAR(24) NOT NULL DEFAULT 'unknown',
  shikai_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
  bankai_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
  mastery INTEGER NOT NULL DEFAULT 0 CHECK (mastery BETWEEN 0 AND 100),
  release_state VARCHAR(12) NOT NULL DEFAULT 'sealed'
    CHECK (release_state IN ('sealed','shikai','bankai')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS rpg_combat_events (
  id BIGSERIAL PRIMARY KEY,
  battle_id UUID NOT NULL,
  actor_user_id TEXT NOT NULL,
  target_user_id TEXT NOT NULL,
  event JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS rpg_char_level_idx ON rpg_characters(level DESC);
CREATE INDEX IF NOT EXISTS rpg_combat_battle_idx ON rpg_combat_events(battle_id,created_at);
