CREATE TABLE users (
  id TEXT PRIMARY KEY,
  google_id TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE codes (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id),
  claim_hash TEXT,
  url TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'blocked', 'deleted')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  owned_at TEXT
);
CREATE INDEX codes_user ON codes(user_id);
CREATE INDEX codes_checked ON codes(checked_at) WHERE status = 'active';

CREATE TABLE daily_scans (
  code_id TEXT NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (code_id, day)
) WITHOUT ROWID;
CREATE INDEX daily_scans_day ON daily_scans(day);

CREATE TABLE reports (
  id INTEGER PRIMARY KEY,
  code_id TEXT NOT NULL REFERENCES codes(id),
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  alerted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX reports_code ON reports(code_id);
CREATE INDEX reports_new ON reports(id) WHERE alerted = 0;

CREATE TABLE limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
) WITHOUT ROWID;
