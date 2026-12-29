// The Instagram landing variant: the same browser tool embedded on the first
// screen (the copy's "tool embedded below" / "tool above"), then the approved
// copy's sections in the same family as the field guide — item galleries as
// equal-width Cards, FAQ rows, and a closing action back to the tool on this
// page. No new look, no new dependency.

import { Cards, Closing, Faq, HeroTool, inline } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { NativeRouteProps } from "./registry";
import { MetadataCleaner } from "./MetadataCleaner";

type Item = { title?: string; body?: string };
type VariantSection = { id: string; title?: string; body?: string; items?: Item[] };

/** A card body longer than 40 characters wraps under 45 characters in the two-column grid; it reads as a paragraph. */
function readsAsParagraph(items: Item[]): boolean {
  return items.some((it) => (it.body?.length ?? 0) > 40);
}
type FaqEntryJson = { question: string; answer: string };

export default function RemoveAiLabelInstagramPage({ content, config, route }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const raw = content as unknown as {
    h1: string;
    heroText: string;
    sections?: VariantSection[];
    faq?: FaqEntryJson[];
  };
  const sections = raw.sections ?? [];
  const faq = raw.faq ?? [];

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <HeroTool id="tool" title={raw.h1} intro={raw.heroText}>
          <MetadataCleaner t={t} />
        </HeroTool>
        {route.lastModified ? (
          <div className="ss-container">
            <p className="ss-page-head ss-small ss-muted">
              Last updated <time dateTime={route.lastModified}>{route.lastModified}</time>
            </p>
          </div>
        ) : null}
        <div className="ss-lines">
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
                  Posting to Facebook instead?{" "}
                  <a href="/remove-ai-label-facebook/">Clean the file before Facebook adds its own label</a>.
                </p>
              </div>
            </section>
          ) : null}
          <Closing
            title={t["closing.title"]}
            action={
              <a className="ss-primary" href="#tool">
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
