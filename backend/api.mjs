// The site's own /api layer (backend contract: 11 declared routes).
//
// This site launches free-first (the pricing contract's publicSalesAllowed is
// false): it sells nothing and has no sign-in UI, so no page links into
// /api/auth or /api/pay, and those routes answer honestly that they are not
// connected. What works for real today: the contact form (D1, rate limited)
// and the measurement kit's event log. When the owner enables accounts or
// payments, the platform's auth kit (lib/shipsite-auth.mjs, mounted first in
// worker.mjs) answers the auth routes and the checkout flow turns on without
// a route change.

const PLAN_LIMITS = {
  free: { price_usd: 0, usage_per_month: 30, files_per_job: 1 },
  pro: { price_usd: 5, usage_per_month: 2000, files_per_job: 100 },
  "pro-annual": { price_usd: 50, usage_per_month: 2000, files_per_job: 100 },
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function redirect(location, status = 302) {
  return new Response(null, { status, headers: { Location: location, "Cache-Control": "no-store" } });
}

/** A visitor navigating (Accept: text/html) gets a page or redirect; scripts get JSON. */
function isBrowser(request) {
  return (request.headers.get("Accept") || "").includes("text/html");
}

async function readJson(request, limit = 20000) {
  try {
    const text = await request.text();
    if (text.length > limit) return null;
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const EVENT_NAME = /^[a-zA-Z][a-zA-Z0-9_]{1,39}$/;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_MAX = 20;

async function ipHashFor(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + "|" + (env.SHIPSITE_PROJECT_ID || "")));
  return Array.from(new Uint8Array(digest)).slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/api";
  const method = request.method;
  const db = env.DB;

  // --- Sign-in (the platform's auth kit answers these when the owner's
  // Google bridge is bound; this site runs free-first, so the honest
  // not-connected answers are below). ---

  if (path === "/api/auth/config" && method === "GET") {
    return json({ provider: "google", configured: false, sign_in_ready: false });
  }
  if (path === "/api/auth/google/start" && method === "GET") {
    return isBrowser(request) ? redirect("/") : json({ error: "auth_not_configured" }, 503);
  }
  if (path === "/api/auth/google/callback" && method === "GET") {
    if (isBrowser(request)) {
      const to = new URL("/", url.origin);
      to.searchParams.set("auth", "unavailable");
      return redirect(to.toString());
    }
    return json({ error: "auth_not_configured" }, 503);
  }
  if (path === "/api/auth/me" && method === "GET") {
    return json({ signedIn: false, user: null, session: null, plan: "free", subscription: false });
  }
  if (path === "/api/auth/logout" && (method === "POST" || method === "GET")) {
    if (method === "GET") return redirect("/");
    const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    headers.append("Set-Cookie", "shipsite_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
  }

  // --- Payments (free-first: checkout is not enabled anywhere; no page links
  // here. GET /api/pay/plan answers the pricing contract's real numbers.) ---

  if (path === "/api/pay/plan" && method === "GET") {
    return json({ paid: false, plan: "free", limits: PLAN_LIMITS.free, refill_at: null, plans: PLAN_LIMITS });
  }
  if (path === "/api/pay/checkout" && method === "GET") {
    return isBrowser(request) ? redirect("/pricing/") : json({ error: "payment_not_connected" }, 503);
  }
  if (path === "/api/pay/return" && method === "GET") {
    return isBrowser(request) ? redirect("/pricing/") : json({ error: "unknown_order" }, 400);
  }
  if (path === "/api/pay/portal" && method === "GET") {
    return isBrowser(request) ? redirect("/") : json({ error: "sign_in_required" }, 401);
  }
  if (path === "/api/pay/status" && method === "GET") {
    return json({ keysBound: false, mode: "setup", ready: false, project: env.SHIPSITE_PROJECT_ID || null, products: [] });
  }
  if (path === "/api/pay/webhook" && method === "POST") {
    // No signing secret is bound while payments are not connected, so no
    // signature can be verified: every notification is invalid and writes
    // nothing (the contract's forged-signature acceptance case).
    await request.text().catch(() => "");
    return json({ error: "invalid_signature" }, 400);
  }

  // --- The contact form (real D1 storage) and the measurement kit's events. ---

  if (path === "/api/_site/contact") {
    if (method === "GET") return redirect("/contact/");
    if (method !== "POST") return json({ error: "method_not_allowed" }, 405);
    if (!db) return json({ error: "storage_unavailable" }, 503);
    const body = await readJson(request);
    if (!body || typeof body !== "object") return json({ error: "invalid_input" }, 400);
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 200) : "";
    const email = typeof body.email === "string" ? body.email.trim().slice(0, 320) : "";
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 10000) : "";
    const badFields = [];
    if (!EMAIL.test(email)) badFields.push("email");
    if (!message) badFields.push("message");
    if (badFields.length) return json({ error: "invalid_input", fields: badFields }, 400);

    const ipHash = await ipHashFor(request, env);
    const now = Date.now();
    const recent = await db
      .prepare("SELECT window_start_ms, count FROM shipsite_contact_rate WHERE ip_hash = ?")
      .bind(ipHash)
      .first();
    if (recent && now - Number(recent.window_start_ms) < RATE_WINDOW_MS && Number(recent.count) >= RATE_MAX) {
      return json({ error: "rate_limited" }, 429);
    }
    if (!recent || now - Number(recent.window_start_ms) >= RATE_WINDOW_MS) {
      await db
        .prepare(
          "INSERT INTO shipsite_contact_rate (ip_hash, window_start_ms, count) VALUES (?, ?, 1) " +
            "ON CONFLICT (ip_hash) DO UPDATE SET window_start_ms = excluded.window_start_ms, count = 1"
        )
        .bind(ipHash, now)
        .run();
    } else {
      await db.prepare("UPDATE shipsite_contact_rate SET count = count + 1 WHERE ip_hash = ?").bind(ipHash).run();
    }
    await db
      .prepare("INSERT INTO shipsite_contact_messages (name, email, message, created_at) VALUES (?, ?, ?, ?)")
      .bind(name, email, message, new Date().toISOString())
      .run();
    return json({ ok: true });
  }

  if (path === "/api/_site/subscribe") {
    if (method === "GET") return redirect("/");
    if (method !== "POST") return json({ error: "method_not_allowed" }, 405);
    if (!db) return json({ error: "storage_unavailable" }, 503);
    const body = await readJson(request, 2000);
    if (!body || typeof body !== "object") return json({ error: "invalid_input" }, 400);
    const email = typeof body.email === "string" ? body.email.trim().slice(0, 320).toLowerCase() : "";
    if (!EMAIL.test(email)) return json({ error: "invalid_input", fields: ["email"] }, 400);
    const ipHash = await ipHashFor(request, env);
    const now = Date.now();
    const recent = await db
      .prepare("SELECT window_start_ms, count FROM shipsite_contact_rate WHERE ip_hash = ?")
      .bind(ipHash)
      .first();
    if (recent && now - Number(recent.window_start_ms) < RATE_WINDOW_MS && Number(recent.count) >= RATE_MAX) {
      return json({ error: "rate_limited" }, 429);
    }
    if (!recent || now - Number(recent.window_start_ms) >= RATE_WINDOW_MS) {
      await db
        .prepare(
          "INSERT INTO shipsite_contact_rate (ip_hash, window_start_ms, count) VALUES (?, ?, 1) " +
            "ON CONFLICT (ip_hash) DO UPDATE SET window_start_ms = excluded.window_start_ms, count = 1"
        )
        .bind(ipHash, now)
        .run();
    } else {
      await db.prepare("UPDATE shipsite_contact_rate SET count = count + 1 WHERE ip_hash = ?").bind(ipHash).run();
    }
    await db
      .prepare("INSERT INTO shipsite_subscribers (email, created_at) VALUES (?, ?) ON CONFLICT (email) DO NOTHING")
      .bind(email, new Date().toISOString())
      .run();
    return json({ ok: true });
  }

  if (path === "/api/_site/events" && method === "POST") {
    const body = await readJson(request, 60000);
    const rows = body && Array.isArray(body.events) ? body.events : body && body.name ? [body] : null;
    if (!rows || rows.length > 25) return json({ ok: false }, 400);
    if (db) {
      const now = new Date().toISOString();
      for (const row of rows.slice(0, 25)) {
        const name = typeof row?.name === "string" && EVENT_NAME.test(row.name) ? row.name : "";
        if (!name) continue;
        const sitePath = typeof row?.path === "string" && row.path.length <= 300 ? row.path : "/";
        let props = "{}";
        try {
          props = JSON.stringify(row?.props && typeof row.props === "object" ? row.props : {}).slice(0, 4000);
        } catch {
          props = "{}";
        }
        const sid = typeof row?.sid === "string" ? row.sid.slice(0, 64) : "";
        try {
          await db
            .prepare("INSERT INTO shipsite_events (name, path, props, sid, created_at) VALUES (?, ?, ?, ?, ?)")
            .bind(name, sitePath, props, sid, now)
            .run();
        } catch {
          /* an event that cannot be stored never breaks the page */
        }
      }
    }
    return json({ ok: true });
  }

  // Known API paths answered with the wrong method get JSON; an unknown /api
  // path is not an API route: fall through to the assets layer, whose 404
  // page answers a visitor with the site's normal HTML 404.
  if (path.startsWith("/api/auth/") || path.startsWith("/api/pay/") || path === "/api/_site/events" || path === "/api/_site/contact" || path === "/api/_site/subscribe") {
    return json({ error: "method_not_allowed" }, 405);
  }
  return null;
}
