// Shared document layout for the legal pages (privacy, terms, cookies,
// refund): plain, readable documents in the site's chrome and type — one
// hero line, then each approved section in its order, prose first, lists and
// steps where the copy has them, the FAQ last, then the way back to the tool.
// Pages drawn this same way share this layout; each route still has its own
// page component.

import { Closing, Faq, inline, Points, Section } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { NativeRouteProps } from "./registry";

type Step = { title?: string; body?: string };
type Item = { title?: string; body?: string };
export type TableSpec = {
  caption?: string;
  columns: string[];
  rows: { cells: string[]; sourceUrl?: string; observedAt?: string }[];
  lastCheckedAt?: string;
};
type DocSection = {
  id: string;
  title?: string;
  body?: string;
  items?: (string | Item)[];
  steps?: Step[];
  table?: TableSpec;
};
type FaqEntry = { question: string; answer: string };
type Cta = { label: string; href: string; primary?: boolean };

const asItem = (it: string | Item): Item => (typeof it === "string" ? { body: it } : it);

export function TableBlock({ table }: { table: TableSpec }) {
  const checked = table.lastCheckedAt ?? table.rows.find((r) => r.observedAt)?.observedAt;
  return (
    <div className="ss-scroll">
      <table className="data-table">
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Aspect</span>
            </th>
            {table.columns.map((col) => (
              <th scope="col" key={col}>
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, ri) => (
            <tr key={ri}>
              <th scope="row">{row.cells[0]}</th>
              {table.columns.map((col, ci) => {
                const cell = row.cells[ci + 1];
                return (
                  <td key={col}>
                    {cell === undefined ? <span className="rl-na">—</span> : cell}
                    {ci === 0 && row.sourceUrl ? (
                      <>
                        {" "}
                        <a href={row.sourceUrl}>{new URL(row.sourceUrl).host}</a>
                      </>
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {checked ? (
        <p className="ss-small ss-muted">
          <time dateTime={checked}>{checked}</time>
        </p>
      ) : null}
    </div>
  );
}

export function LegalDoc({ content, config }: NativeRouteProps) {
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
  const faq = raw.faq ?? [];
  const ctas = raw.ctas ?? [];
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <div className="ss-container">
          <header className="ss-page-head">
            <h1>{raw.h1}</h1>
            <p className="ss-lede">{raw.heroText}</p>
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
        {sections.map((s) => (
          <section key={s.id} id={s.id} className="ss-section" data-reading="">
            <div className="ss-container">
              {s.title ? <h2>{s.title}</h2> : null}
              {s.body ? <div className="rl-prose">{inline(s.body)}</div> : null}
              {s.items?.length ? (
                <Points
                  items={s.items.map(asItem).map((it) => ({
                    title: it.title ?? "",
                    text: it.body ? inline(it.body) : "",
                    key: it.title ?? it.body ?? "",
                  }))}
                />
              ) : null}
              {s.steps?.length ? (
                <ol className="rl-steps">
                  {s.steps.map((st, i) => (
                    <li key={st.title ?? i}>
                      <span aria-hidden="true">{i + 1}</span>
                      <div>
                        {st.title ? <h3>{st.title}</h3> : null}
                        {st.body ? <p>{inline(st.body)}</p> : null}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : null}
              {s.table ? <TableBlock table={s.table} /> : null}
            </div>
          </section>
        ))}
        {faq.length > 0 ? (
          <section className="ss-section" data-reading="">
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
      </main>
      <SiteFooter config={config} />
    </>
  );
}
