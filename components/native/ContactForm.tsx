"use client";

// The contact form: three fields (name, reply address, message), one submit,
// and a status line that says whether the message was stored. The site's own
// code posts it to the site's own Worker (/api/_site/contact), which keeps it
// in the site's D1 table.

import { useState } from "react";
import type { FormEvent } from "react";
import { uiStringsFor } from "@/lib/ui-strings";

type Strs = ReturnType<typeof uiStringsFor>;

export function ContactForm({ t }: { t: Strs }) {
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!email.includes("@") || !message) {
      setStatus({ ok: false, text: t["contact.invalid"] });
      return;
    }
    setSending(true);
    setStatus({ ok: true, text: t["contact.sending"] });
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus({ ok: true, text: t["contact.ok"] });
      form.reset();
    } catch {
      setStatus({ ok: false, text: t["contact.fail"] });
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="rl-contact" data-shipsite-contact="" onSubmit={onSubmit}>
      <div className="rl-field">
        <label htmlFor="cf-name">{t["contact.name"]}</label>
        <input
          id="cf-name"
          name="name"
          type="text"
          autoComplete="name"
          placeholder={t["contact.phName"]}
        />
      </div>
      <div className="rl-field">
        <label htmlFor="cf-email">{t["contact.email"]}</label>
        <input id="cf-email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="rl-field">
        <label htmlFor="cf-message">{t["contact.message"]}</label>
        <textarea id="cf-message" name="message" rows={6} required placeholder={t["contact.phMessage"]} />
      </div>
      <div className="ss-cluster">
        <button className="ss-primary" type="submit" aria-busy={sending || undefined}>
          {sending ? t["contact.sending"] : t["contact.submit"]}
        </button>
      </div>
      <p className="rl-status" data-shipsite-status="" role="status" aria-live="polite">
        {status?.text ?? ""}
      </p>
    </form>
  );
}
