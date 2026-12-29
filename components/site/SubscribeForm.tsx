"use client";

// Footer and result signup (PRD S2). Stores the address; no mail is sent until a sender is connected.

import { useState } from "react";
import type { FormEvent } from "react";
import { uiStringsFor } from "@/lib/ui-strings";

type Strs = ReturnType<typeof uiStringsFor>;

export function SubscribeForm({ t, id }: { t: Strs; id: string }) {
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    const form = e.currentTarget;
    const email = String(new FormData(form).get("email") ?? "").trim();
    if (!email.includes("@") || !email.includes(".")) {
      setStatus({ ok: false, text: t["subscribe.invalid"] });
      return;
    }
    setSending(true);
    setStatus(null);
    try {
      const res = await fetch("/api/_site/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus({ ok: true, text: t["subscribe.ok"] });
      form.reset();
    } catch {
      setStatus({ ok: false, text: t["subscribe.fail"] });
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="rl-subscribe" data-shipsite-subscribe="" onSubmit={onSubmit}>
      <label htmlFor={id}>{t["subscribe.label"]}</label>
      <div className="ss-cluster">
        <input id={id} name="email" type="email" autoComplete="email" required />
        <button className="ss-primary" type="submit" aria-busy={sending || undefined}>
          {sending ? t["subscribe.sending"] : t["subscribe.button"]}
        </button>
      </div>
      <p className="rl-status" role="status" aria-live="polite">
        {status?.text ?? ""}
      </p>
    </form>
  );
}
