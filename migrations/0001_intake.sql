-- Intake records and their pending reviewer notifications (spec page 9).
-- Apply with: npx wrangler d1 migrations apply nightrounds-intake [--local]

CREATE TABLE submissions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  reference      TEXT NOT NULL UNIQUE,          -- stable, shown to the buyer
  submission_key TEXT NOT NULL UNIQUE,          -- client idempotency key
  payload_hash   TEXT NOT NULL,                 -- same key + same hash = same receipt
  intent         TEXT NOT NULL,                 -- project | jira | sample
  service        TEXT NOT NULL,                 -- endpoint | identity | both | jira | sample
  source_path    TEXT NOT NULL,
  reviewer       TEXT NOT NULL,                 -- project | jira | partner | elijah
  routing_reason TEXT NOT NULL,
  fields_json    TEXT NOT NULL,                 -- validated fields only
  message        TEXT NOT NULL,                 -- the receipt the buyer saw
  is_test        INTEGER NOT NULL DEFAULT 0,    -- excluded from the monthly scoreboard
  received_at    TEXT NOT NULL                  -- UTC ISO 8601
);

CREATE TABLE notifications (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER NOT NULL REFERENCES submissions(id),
  reviewer      TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending', -- pending | sending | sent | failed | needs_reconcile
  attempts      INTEGER NOT NULL DEFAULT 0,
  last_error    TEXT,
  updated_at    TEXT NOT NULL
);

CREATE INDEX notifications_status ON notifications(status);
