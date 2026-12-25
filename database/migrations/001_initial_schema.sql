-- Initial PostgreSQL / Supabase schema for తెలుగు కాలమానం (Telugu Kaalamaanam)

CREATE TABLE IF NOT EXISTS locations (
    id TEXT PRIMARY KEY,
    city TEXT NOT NULL,
    city_te TEXT,
    country TEXT NOT NULL,
    country_te TEXT,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    timezone TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    preferred_language TEXT NOT NULL DEFAULT 'te',
    preferred_theme TEXT NOT NULL DEFAULT 'dark',
    preferred_location_id TEXT REFERENCES locations(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS family_members (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    relationship TEXT NOT NULL,
    birth_date DATE NOT NULL,
    birth_time TIME NULL,
    birth_location_id TEXT REFERENCES locations(id) ON DELETE SET NULL,
    birth_city TEXT,
    birthday_observance_method TEXT NOT NULL DEFAULT 'JANMA_TITHI',
    anniversary_date DATE NULL,
    reminders_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    photo_data_url TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_family_members_user_id ON family_members(user_id);

CREATE TABLE IF NOT EXISTS personal_events (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    family_member_id TEXT REFERENCES family_members(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    event_name TEXT NOT NULL,
    recurrence_rule TEXT NOT NULL,
    observance_convention TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_personal_events_user_id ON personal_events(user_id);

CREATE TABLE IF NOT EXISTS reminders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL REFERENCES personal_events(id) ON DELETE CASCADE,
    scheduled_at TIMESTAMPTZ NOT NULL,
    delivery_method TEXT NOT NULL DEFAULT 'EMAIL',
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    delivery_status TEXT NOT NULL DEFAULT 'PENDING',
    UNIQUE (event_id, scheduled_at, delivery_method)
);

CREATE TABLE IF NOT EXISTS festival_rules (
    id TEXT PRIMARY KEY,
    canonical_name TEXT NOT NULL,
    telugu_name TEXT NOT NULL,
    category TEXT NOT NULL,
    rule_version TEXT NOT NULL,
    regional_convention TEXT NOT NULL,
    rule_definition JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS calculation_cache (
    cache_key TEXT PRIMARY KEY,
    calculation_type TEXT NOT NULL,
    engine_version TEXT NOT NULL,
    convention_version TEXT NOT NULL,
    calculated_data JSONB NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_calc_cache_expires ON calculation_cache(expires_at);
