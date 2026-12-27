-- The site's own tables: the measurement kit's event log and the contact
-- form's per-visitor rate window (hashed IP, one hour window, 20 messages —
-- the contract's 21st rapid submission answers 429).
CREATE TABLE shipsite_events (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, path TEXT, props TEXT, sid TEXT, created_at TEXT);
CREATE INDEX idx_shipsite_events_name_time ON shipsite_events (name, created_at);
CREATE TABLE shipsite_contact_rate (ip_hash TEXT PRIMARY KEY, window_start_ms INTEGER NOT NULL, count INTEGER NOT NULL);
INSERT OR IGNORE INTO plans (id, price_usd, usage_per_month, files_per_job) VALUES ('free', 0, 30, 1), ('pro', 5, 2000, 100), ('pro-annual', 50, 2000, 100);
