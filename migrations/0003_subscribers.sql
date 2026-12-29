-- Email signup (PRD S2): addresses collected before a sending service is connected.
CREATE TABLE IF NOT EXISTS shipsite_subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
