// The field guide: the approved copy rendered in the pricing page's family —
// same header, footer, page head (text-display h1, ss-lede), section rhythm
// and FAQ rows. Item galleries render as equal-width Cards; the closing action
// returns to the tool on the home page. No new look, no new dependency.

import { Cards, Closing, Faq, inline } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { NativeRouteProps } from "./registry";

type Item = { title?: string; body?: string };
type GuideSection = { id: string; title?: string; body?: string; items?: Item[] };

/** A card body longer than 40 characters wraps under 45 characters in the two-column grid; it reads as a paragraph. */
function readsAsParagraph(items: Item[]): boolean {
  return items.some((it) => (it.body?.length ?? 0) > 40);
}
type FaqEntryJson = { question: string; answer: string };
type Cta = { label: string; href: string; primary?: boolean };

export default function RemoveAiLabelGuidePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const raw = content as unknown as {
    h1: string;
    heroText: string;
    sections?: GuideSection[];
    faq?: FaqEntryJson[];
    ctas?: Cta[];
  };
  const sections = raw.sections ?? [];
  const faq = raw.faq ?? [];
  const ctas = raw.ctas ?? [];
  const primaryCta = ctas.find((x) => x.primary) ?? ctas[0];

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <div className="ss-lines">
          <div className="ss-container">
            <header className="ss-page-head">
              <h1 className="text-display">{raw.h1}</h1>
              <p className="ss-lede">{raw.heroText}</p>
              {route.lastModified ? (
                <p className="ss-small ss-muted">
                  Last updated <time dateTime={route.lastModified}>{route.lastModified}</time>
                </p>
              ) : null}
              {primaryCta ? (
                <p>
                  <a className="ss-primary" href={primaryCta.href}>
                    {primaryCta.label}
                  </a>
                </p>
              ) : null}
            </header>
          </div>
          {sections.map((s) => (
            <section key={s.id} id={s.id} className="ss-section">
              <div className="ss-container">
                {s.title ? <h2>{s.title}</h2> : null}
                {s.body ? <div className="rl-prose">{inline(s.body)}</div> : null}
                {s.items?.length ? (
                  readsAsParagraph(s.items) ? (
                    <div className="rl-prose">
                      {s.items.map((it) => (
                        <div key={it.title ?? it.body}>
                          {it.title ? <h3>{it.title}</h3> : null}
                          {it.body ? <p>{inline(it.body)}</p> : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Cards>
                      {s.items.map((it) => (
                        <article key={it.title ?? it.body}>
                          {it.title ? <h3>{it.title}</h3> : null}
                          {it.body ? <p>{inline(it.body)}</p> : null}
                        </article>
                      ))}
                    </Cards>
                  )
                ) : null}
              </div>
            </section>
          ))}
          {faq.length > 0 ? (
            <section className="ss-section" id="faq">
              <div className="ss-container">
                <Faq
                  items={faq.map((f) => ({ question: f.question, answer: inline(f.answer), key: f.question }))}
                />
                <p className="ss-small ss-muted">
                  Coming from Instagram? The <a href="/remove-ai-label-instagram/">Instagram AI-label walkthrough</a>{" "}
                  covers the same clean-and-verify flow plus the label Instagram adds to a post after you publish it.
                  Posting to Facebook instead? <a href="/remove-ai-label-facebook/">Clean the file before Facebook adds its own label</a>.
                </p>
              </div>
            </section>
          ) : null}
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
