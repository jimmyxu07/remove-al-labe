-- The backend contract's 001_init: the schema the auth kit, the payment flow
-- and the contact form read. Applied with:
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote
CREATE TABLE users (id TEXT PRIMARY KEY, google_sub TEXT UNIQUE, email TEXT, tier TEXT DEFAULT 'free', created_at TEXT);
CREATE TABLE sessions (id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), expires_at TEXT, created_at TEXT);
CREATE TABLE plans (id TEXT PRIMARY KEY, price_usd REAL, usage_per_month INTEGER, files_per_job INTEGER);
CREATE TABLE orders (id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), plan_id TEXT, status TEXT, provider_order_id TEXT, created_at TEXT, updated_at TEXT);
CREATE TABLE usage_records (user_id TEXT, period_month TEXT, files_cleaned INTEGER DEFAULT 0, PRIMARY KEY (user_id, period_month));
CREATE TABLE shipsite_contact_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT, message TEXT, created_at TEXT);
