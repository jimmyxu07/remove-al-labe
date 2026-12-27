// The pricing page: the three plans side by side on the first screen, each
// with its price as the checkout would charge it, its allowance, its key
// features and its own action; then the comparison table with its checked
// date, the payment terms, and the questions. Sales are paused for this
// launch (publicSalesAllowed is false): the plans and their terms render as
// the approved copy states them, and no checkout control is shown anywhere —
// each action is the link the copy itself draws.

import { Closing, Faq, inline, Section } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { NativeRouteProps } from "./registry";
import { TableBlock, type TableSpec } from "./LegalDoc";

type Item = { title?: string; body?: string };
type DocSection = { id: string; title?: string; body?: string; items?: Item[]; table?: TableSpec };
type Cta = { label: string; href: string; primary?: boolean; action?: string; product?: string };
type FaqEntry = { question: string; answer: string };

type PlanCard = {
  name: string;
  figure: string;
  per?: string;
  note?: string;
  body: string;
  reco: boolean;
  isFree?: boolean;
  cta?: Cta;
};

function splitPlan(title: string, body: string): Omit<PlanCard, "cta"> {
  const dash = title.indexOf("—");
  const name = dash > 0 ? title.slice(0, dash).trim() : title;
  const spec = dash > 0 ? title.slice(dash + 1).trim() : "";
  let figure = spec;
  let per: string | undefined;
  let note: string | undefined;
  const yearly = spec.match(/^\$([\d,.]+) a month, billed \$([\d,.]+) yearly$/);
  const monthly = spec.match(/^\$([\d,.]+) a month$/);
  if (yearly) {
    figure = `$${yearly[1]}`;
    per = "a month";
    note = `billed $${yearly[2]} yearly`;
  } else if (monthly) {
    figure = `$${monthly[1]}`;
    per = "a month";
  }
  return { name, figure, per, note, body, reco: name.toLowerCase().includes("yearly") };
}

export default function PricingPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const raw = content as unknown as {
    h1: string;
    heroText: string;
    sections?: DocSection[];
    faq?: FaqEntry[];
    ctas?: Cta[];
    schema?: Record<string, unknown>;
  };
  const sections = raw.sections ?? [];
  const ctas = raw.ctas ?? [];
  const faq = raw.faq ?? [];
  const freeCta = ctas.find((x) => x.href === "/");
  const yearlyCta = ctas.find((x) => /yearly/i.test(x.label));
  const monthlyCta = ctas.find((x) => x.href !== "/" && !/yearly/i.test(x.label));
  const plansSection = sections.find((s) => s.items?.length);
  // Sales are paused for this launch (publicSalesAllowed false, requiresBilling
  // false): the plans render as information and no checkout-named action is
  // drawn — the route's own required state is "checkout_unavailable_or_removed".
  const billingOn =
    config.runtimeRequirements?.requiresBilling !== false &&
    config.publicSalesAllowed !== false;
  const cards: PlanCard[] = (plansSection?.items ?? []).map((it) => {
    const card = splitPlan(it.title ?? "", it.body ?? "");
    const lower = card.name.toLowerCase();
    const isFree = lower.includes("free");
    const cta = isFree ? freeCta : lower.includes("yearly") ? yearlyCta : monthlyCta;
    const showCta = !!cta && (isFree || billingOn);
    return { ...card, isFree, cta: showCta ? cta : undefined };
  });

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <div className="ss-lines">
        <div className="ss-container">
          <header className="ss-page-head">
            <h1 className="text-display">{raw.h1}</h1>
            <p className="ss-lede">{raw.heroText}</p>
          </header>
        </div>
        {plansSection ? (
          <section className="ss-section" id={plansSection.id}>
            <div className="ss-container">
              {plansSection.title ? <h2>{plansSection.title}</h2> : null}
              {plansSection.body ? <div className="rl-prose">{inline(plansSection.body)}</div> : null}
              <div className="rl-plans">
                {cards.map((card) => (
                  <article key={card.name} className={card.reco ? "rl-plan rl-plan-reco" : "rl-plan"}>
                    <h3>{card.name}</h3>
                    <div className="rl-pricebox">
                      <span className="rl-price">{card.figure}</span>
                      {card.per ? <span className="rl-per">{card.per}</span> : null}
                    </div>
                    {card.note ? <p className="rl-billnote">{card.note}</p> : null}
                    <p className="rl-plan-body">{card.body ? inline(card.body) : null}</p>
                    {card.cta ? (
                      <a className={card.reco ? "ss-primary" : "ss-secondary"} href={card.cta.href}>
                        {card.cta.label}
                      </a>
                    ) : !card.isFree ? (
                      <span className="ss-plan-coming">Coming soon</span>
                    ) : null}
                  </article>
                ))}
              </div>
            </div>
          </section>
        ) : null}
        {sections
          .filter((s) => s !== plansSection)
          .map((s) => (
            <section key={s.id} id={s.id} className="ss-section">
              <div className="ss-container">
                {s.title ? <h2>{s.title}</h2> : null}
                {s.body ? <div className="rl-prose">{inline(s.body)}</div> : null}
                {s.table ? <TableBlock table={s.table} /> : null}
              </div>
            </section>
          ))}
        {faq.length > 0 ? (
          <section className="ss-section">
            <div className="ss-container">
              <Faq items={faq.map((f) => ({ question: f.question, answer: inline(f.answer), key: f.question }))} />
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
