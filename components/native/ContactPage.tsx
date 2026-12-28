// The contact page: the working form where the eye lands, then what to write
// about and what to include beside each other, then what sits outside the
// site's help, then the way back to the tool.

import { Closing, inline, Points, Section } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { NativeRouteProps } from "./registry";
import { ContactForm } from "./ContactForm";

type Item = { title?: string; body?: string };
type DocSection = { id: string; title?: string; body?: string; items?: Item[] };
type Cta = { label: string; href: string; primary?: boolean };

export default function ContactPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const raw = content as unknown as {
    h1: string;
    heroText: string;
    sections?: DocSection[];
    ctas?: Cta[];
    schema?: Record<string, unknown>;
  };
  const sections = raw.sections ?? [];
  const ctas = raw.ctas ?? [];
  const itemSections = sections.filter((s) => s.items?.length);
  const proseSections = sections.filter((s) => !s.items?.length);
  const a = itemSections[0];
  const b = itemSections[1];
  const points = (s: DocSection) => (
    <Points
      items={(s.items ?? []).map((it) => ({
        title: it.title ?? "",
        text: it.body ? inline(it.body) : "",
        key: it.title ?? it.body ?? "",
      }))}
    />
  );
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <div className="ss-lines">
        <section className="ss-section" id="contact-intro">
        <div className="ss-container">
          <header className="ss-page-head">
            <h1>{raw.h1}</h1>
            <p className="ss-lede">{raw.heroText}</p>
            {route.lastModified ? (
              <p className="ss-small ss-muted">
                Last updated <time dateTime={route.lastModified}>{route.lastModified}</time>
              </p>
            ) : null}
            {ctas.length > 0 ? (
              <p className="ss-cluster">
                {ctas.map((cta) => (
                  <a key={cta.label} className={cta.primary ? "ss-primary" : "ss-secondary"} href={cta.href}>
                    {cta.label}
                  </a>
                ))}
              </p>
            ) : null}
          </header>
        </div>
        </section>
        <section className="ss-section" id="write">
          <div className="ss-container">
            <div className="rl-formcard">
              <ContactForm t={t} />
            </div>
          </div>
        </section>
        {a && b ? (
          <div className="rl-duo">
            <Section id={a.id} title={a.title} lead={a.body ? inline(a.body) : undefined}>
              {points(a)}
            </Section>
            <Section id={b.id} title={b.title} lead={b.body ? inline(b.body) : undefined}>
              {points(b)}
            </Section>
          </div>
        ) : itemSections[0] ? (
          <Section
            id={itemSections[0].id}
            title={itemSections[0].title}
            lead={itemSections[0].body ? inline(itemSections[0].body) : undefined}
          >
            {points(itemSections[0])}
          </Section>
        ) : null}
        {proseSections.map((s) => (
          <Section key={s.id} id={s.id} title={s.title} lead={s.body ? inline(s.body) : undefined}>
            {s.id === "what-we-cannot-help-with" ? (
              <figure className="rl-route">
                <span className="rl-route-step">You describe it</span>
                <span className="rl-route-arrow" aria-hidden="true">→</span>
                <span className="rl-route-step">The form sends it</span>
                <span className="rl-route-arrow" aria-hidden="true">→</span>
                <span className="rl-route-step">The owner reads it</span>
                <figcaption className="ss-small ss-muted">The form is the whole journey — and card details never belong in a message.</figcaption>
              </figure>
            ) : null}
          </Section>
        ))}
        <Closing
          title={t["closing.title"]}
          action={
            <a className="ss-primary" href="/">
              {t["closing.action"]}
            </a>
          }
        />
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
