-- PostgreSQL 16 with PostGIS. Same tables as server/storage-sqlite.ts.
-- Nothing uses this file yet. A PostgreSQL class must implement the Storage interface in server/storage.ts first.
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TYPE user_role AS ENUM ('player', 'editor', 'admin');
CREATE TYPE override_state AS ENUM ('draft', 'approved', 'rejected', 'published');
CREATE TYPE report_state AS ENUM ('open', 'confirmed', 'resolved', 'rejected');
CREATE TYPE release_kind AS ENUM ('baseline', 'publish', 'rollback');

CREATE TABLE users (
  id uuid PRIMARY KEY,
  name text NOT NULL UNIQUE CHECK (name ~ '^[a-z0-9][a-z0-9_-]{2,23}$'),
  role user_role NOT NULL,
  hash text NOT NULL,
  created timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created timestamptz NOT NULL DEFAULT now(),
  expires timestamptz NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE INDEX sessions_expires ON sessions(expires);

CREATE TABLE saves (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  rev integer NOT NULL CHECK (rev > 0),
  updated timestamptz NOT NULL,
  profile jsonb NOT NULL
);

CREATE TABLE map_reports (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  at timestamptz NOT NULL DEFAULT now(),
  state report_state NOT NULL DEFAULT 'open',
  kind text NOT NULL,
  note text NOT NULL CHECK (length(note) <= 500),
  location geometry(Point, 4326) NOT NULL,
  src text,
  map_version text NOT NULL,
  reply text NOT NULL DEFAULT ''
);
CREATE INDEX map_reports_state ON map_reports(state, at DESC);
CREATE INDEX map_reports_user ON map_reports(user_id);
CREATE INDEX map_reports_location ON map_reports USING gist (location);

CREATE TABLE overrides (
  id text PRIMARY KEY,
  state override_state NOT NULL,
  rev integer NOT NULL,
  -- No foreign key. The id must survive when the account is deleted.
  author_id uuid,
  created timestamptz NOT NULL,
  updated timestamptz NOT NULL,
  -- json, not jsonb: publish compares the text with the file, so the key order must stay.
  body json NOT NULL,
  deleted boolean NOT NULL DEFAULT false,
  op text GENERATED ALWAYS AS (body->>'op') STORED,
  src text GENERATED ALWAYS AS (body->>'src') STORED,
  near geometry(Point, 4326) GENERATED ALWAYS AS (
    CASE WHEN body->'near' IS NOT NULL THEN ST_SetSRID(ST_MakePoint((body->'near'->>0)::double precision, (body->'near'->>1)::double precision), 4326) END
  ) STORED
);
CREATE INDEX overrides_state ON overrides(state) WHERE NOT deleted;
CREATE INDEX overrides_src ON overrides(src);
CREATE INDEX overrides_near ON overrides USING gist (near);

CREATE TABLE audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL,
  actor_id text NOT NULL,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text NOT NULL,
  before jsonb,
  after jsonb,
  reason text NOT NULL
);
CREATE INDEX audit_entity ON audit(entity, entity_id, id DESC);

CREATE TABLE correction_releases (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL,
  actor_id text NOT NULL,
  kind release_kind NOT NULL,
  reason text NOT NULL,
  restores integer REFERENCES correction_releases(id),
  -- json, not jsonb: the key order must match the file for the hand edit check.
  corrections json NOT NULL
);

CREATE TABLE map_releases (
  version text NOT NULL,
  hash text NOT NULL,
  seen timestamptz NOT NULL,
  manifest jsonb NOT NULL,
  PRIMARY KEY (version, hash)
);

CREATE TABLE missions (
  id text PRIMARY KEY,
  rev integer NOT NULL,
  updated timestamptz NOT NULL,
  body jsonb NOT NULL
);

CREATE TABLE rules_versions (
  seq integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  version text NOT NULL UNIQUE,
  at timestamptz NOT NULL,
  actor_id text NOT NULL,
  reason text NOT NULL,
  body jsonb NOT NULL
);

CREATE TABLE metrics (
  day date NOT NULL,
  tier text NOT NULL CHECK (tier IN ('low', 'medium', 'high', 'ultra')),
  renderer text NOT NULL,
  fps_p50 real NOT NULL,
  fps_p5 real NOT NULL,
  tile_load_ms real NOT NULL
);
CREATE INDEX metrics_day ON metrics(day);

CREATE FUNCTION refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION '% is append-only', TG_TABLE_NAME; END $$;
CREATE TRIGGER audit_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON audit FOR EACH STATEMENT EXECUTE FUNCTION refuse_change();
CREATE TRIGGER rules_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON rules_versions FOR EACH STATEMENT EXECUTE FUNCTION refuse_change();
