-- Crossed Wires: initial schema.
-- Netlify applies this file automatically on deploy. Never edit it after it has been
-- applied; add a new migration instead.

CREATE TABLE rooms (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code          text NOT NULL UNIQUE,
  title         text NOT NULL,
  request       text NOT NULL,
  status        text NOT NULL DEFAULT 'collecting'
                CHECK (status IN ('collecting', 'analyzing', 'revealed', 'finalizing', 'finalized')),
  is_demo       boolean NOT NULL DEFAULT false,
  analysis      jsonb,
  creator_hash  text,
  busy_since    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  revealed_at   timestamptz,
  expires_at    timestamptz NOT NULL DEFAULT (now() + interval '7 days')
);
CREATE INDEX rooms_creator_idx ON rooms (creator_hash, created_at);
CREATE INDEX rooms_expires_idx ON rooms (expires_at);

CREATE TABLE participants (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id       uuid NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  name          text NOT NULL,
  role_label    text,
  token_hash    text,
  is_host       boolean NOT NULL DEFAULT false,
  is_simulated  boolean NOT NULL DEFAULT false,
  persona       jsonb,
  submitted_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX participants_room_idx ON participants (room_id);
CREATE UNIQUE INDEX participants_token_idx ON participants (token_hash) WHERE token_hash IS NOT NULL;

CREATE TABLE questions (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id   uuid NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  position  integer NOT NULL,
  text      text NOT NULL,
  hint      text,
  UNIQUE (room_id, position)
);

CREATE TABLE answers (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id     uuid NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
  participant_id  uuid NOT NULL REFERENCES participants (id) ON DELETE CASCADE,
  body            text NOT NULL,
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (question_id, participant_id)
);
CREATE INDEX answers_participant_idx ON answers (participant_id);

CREATE TABLE disagreements (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id         uuid NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  position        integer NOT NULL,
  topic           text NOT NULL,
  why_it_matters  text NOT NULL,
  severity        text NOT NULL CHECK (severity IN ('high', 'medium', 'low')),
  question_ids    jsonb NOT NULL DEFAULT '[]'::jsonb,
  positions       jsonb NOT NULL DEFAULT '[]'::jsonb
);
CREATE INDEX disagreements_room_idx ON disagreements (room_id, position);

CREATE TABLE resolution_options (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  disagreement_id  uuid NOT NULL REFERENCES disagreements (id) ON DELETE CASCADE,
  label            text NOT NULL,
  decision         text NOT NULL,
  source           text NOT NULL CHECK (source IN ('ai', 'participant')),
  created_by       uuid REFERENCES participants (id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX resolution_options_disagreement_idx ON resolution_options (disagreement_id, created_at);

CREATE TABLE votes (
  disagreement_id  uuid NOT NULL REFERENCES disagreements (id) ON DELETE CASCADE,
  participant_id   uuid NOT NULL REFERENCES participants (id) ON DELETE CASCADE,
  option_id        uuid NOT NULL REFERENCES resolution_options (id) ON DELETE CASCADE,
  voted_at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (disagreement_id, participant_id)
);

CREATE TABLE briefs (
  room_id     uuid PRIMARY KEY REFERENCES rooms (id) ON DELETE CASCADE,
  content     jsonb NOT NULL,
  markdown    text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- One row per AI Gateway call. Used to cap AI usage per room and to show what the AI did.
CREATE TABLE ai_runs (
  id             bigserial PRIMARY KEY,
  room_id        uuid REFERENCES rooms (id) ON DELETE CASCADE,
  kind           text NOT NULL,
  model          text NOT NULL,
  ok             boolean NOT NULL,
  latency_ms     integer NOT NULL,
  input_tokens   integer,
  output_tokens  integer,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_runs_room_idx ON ai_runs (room_id);
