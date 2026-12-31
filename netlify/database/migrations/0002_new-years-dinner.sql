CREATE TABLE owner_tokens (
  hash text PRIMARY KEY,
  purpose text NOT NULL CHECK (purpose IN ('login', 'session')),
  -- Which host it is, chosen when the login link is opened.
  guest_id uuid REFERENCES guests (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  CHECK (purpose = 'login' OR guest_id IS NOT NULL)
);

-- The token is not hashed, because the owner can show the QR code again.
CREATE TABLE shares (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_slug text NOT NULL REFERENCES events (slug) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE guest_sessions (
  token_hash text PRIMARY KEY,
  share_id integer NOT NULL REFERENCES shares (id) ON DELETE CASCADE,
  guest_id uuid NOT NULL REFERENCES guests (id) ON DELETE CASCADE
);

-- What a diner gets instead of the normal dish. It takes away only the
-- conflicts in "solves", so a forgotten one still shows as "cannot eat it".
CREATE TABLE exceptions (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dish text NOT NULL,
  guest_id uuid NOT NULL REFERENCES guests (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('own', 'asked')),
  solves text[] NOT NULL,
  ingredients text[] NOT NULL,
  note text NOT NULL,
  -- The dish that the diner gets instead.
  replacement text,
  -- What the menu of the diner says, when that differs from the dish.
  name text,
  description text
);

-- One row at most.
CREATE TABLE progress (
  only_row boolean PRIMARY KEY DEFAULT true CHECK (only_row),
  course text NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);

-- A running timer has an end, and a paused one the time that is left.
CREATE TABLE timers (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 80),
  dish text,
  seconds integer NOT NULL CHECK (seconds BETWEEN 1 AND 86400),
  ends_at timestamptz,
  left_ms integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((ends_at IS NULL) <> (left_ms IS NULL)),
  -- Two people who start the same step get one timer. A finished timer makes
  -- room for a new one, see startTimer.
  UNIQUE NULLS NOT DISTINCT (label, dish)
);
