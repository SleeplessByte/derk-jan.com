-- For every event. "details" has what the public repository may not have.
CREATE TABLE events (
  slug text PRIMARY KEY,
  details jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- One row for each person, however many events they come to. An invitation by
-- mail needs only an address, and a dinner only a name.
CREATE TABLE guests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text,
  email text UNIQUE CHECK (email = lower(email)),
  diet text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (name IS NOT NULL OR email IS NOT NULL)
);

CREATE TABLE guest_events (
  guest_id uuid NOT NULL REFERENCES guests (id) ON DELETE CASCADE,
  event_slug text NOT NULL REFERENCES events (slug) ON DELETE CASCADE,
  is_host boolean NOT NULL DEFAULT false,
  PRIMARY KEY (guest_id, event_slug)
);
