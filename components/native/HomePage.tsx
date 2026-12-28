// The home page: the tool itself first (H1, then the working bench), the
// sample run of the real engine just below it, then the page's sections in
// the approved copy's order. One composition, drawn from the approved draft:
// the two proof sections (how it works, what it handles) sit side by side.

import { Closing, Faq, HeroTool, inline, Points, Section } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { NativeRouteProps } from "./registry";
import { MetadataCleaner } from "./MetadataCleaner";
import { SampleBench } from "./SampleBench";

type Step = { title: string; body: string };
type Item = { title: string; body: string };
type TableSpec = {
  caption?: string;
  columns: string[];
  rows: { cells: string[] }[];
  lastCheckedAt?: string;
};
type HomeSection = {
  id: string;
  title?: string;
  body?: string;
  steps?: Step[];
  items?: Item[];
  table?: TableSpec;
};
type FaqEntryJson = { question: string; answer: string };

function Duo({ stepsSec, tableSec }: { stepsSec: HomeSection; tableSec: HomeSection }) {
  const tbl = tableSec.table;
  return (
    <div className="rl-duo">
      <Section id={stepsSec.id} title={stepsSec.title} lead={stepsSec.body ? inline(stepsSec.body) : undefined}>
        <ol className="rl-steps">
          {(stepsSec.steps ?? []).map((st, i) => (
            <li key={st.title}>
              <span aria-hidden="true">{i + 1}</span>
              <div>
                <h3>{st.title}</h3>
                <p>{inline(st.body)}</p>
              </div>
            </li>
          ))}
        </ol>
        {stepsSec.id === "how-it-works" ? (
          <figure className="rl-desk">
            <img
              src="/images/desk-review.png"
              alt="A creator at a desk reviewing a file's metadata tags before publishing"
              width={960}
              height={640}
            />
            <figcaption>Check the file on your own desk. The clean runs in this tab.</figcaption>
          </figure>
        ) : null}
      </Section>
      <Section id={tableSec.id} title={tableSec.title} lead={tableSec.body ? inline(tableSec.body) : undefined}>
        {tbl ? (
          <div className="ss-scroll">
            <table className="data-table">
              {tbl.caption ? <caption>{tbl.caption}</caption> : null}
              <thead>
                <tr>
                  {tbl.columns.map((col) => (
                    <th scope="col" key={col}>
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tbl.rows.map((row, ri) => (
                  <tr key={ri}>
                    {row.cells.map((cell, ci) =>
                      ci === 0 ? (
                        <th scope="row" key={ci}>
                          {cell}
                        </th>
                      ) : (
                        <td key={ci}>{cell}</td>
                      )
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {tbl.lastCheckedAt ? (
              <p className="ss-small ss-muted">
                <time dateTime={tbl.lastCheckedAt}>{tbl.lastCheckedAt}</time>
              </p>
            ) : null}
          </div>
        ) : null}
      </Section>
    </div>
  );
}

export default function HomePage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const c = content;
  const sections = (c.sections ?? []) as unknown as HomeSection[];
  const faq = ((c as unknown as { faq?: FaqEntryJson[] }).faq ?? []) as FaqEntryJson[];

  const nodes: React.ReactNode[] = [];
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    const next = sections[i + 1];
    if (s.steps && next?.table) {
      nodes.push(<Duo key={`${s.id}-${next.id}`} stepsSec={s} tableSec={next} />);
      i++;
      continue;
    }
    if (s.items) {
      nodes.push(
        <Section key={s.id} id={s.id} title={s.title} lead={s.body ? inline(s.body) : undefined}>
          <Points items={s.items.map((it) => ({ title: it.title, text: inline(it.body), key: it.title }))} />
          {s.id === "limitations" ? (
            <figure className="rl-strip" aria-label="What one clean removes from a file">
              <span className="rl-strip-file">photo.jpg</span>
              <span className="rl-strip-tags">
                <s>EXIF camera data</s>
                <s>GPS coordinates</s>
                <s>XMP metadata</s>
                <s>C2PA Content Credentials</s>
              </span>
              <span className="rl-strip-arrow" aria-hidden="true">→</span>
              <span className="rl-strip-file">clean photo.jpg</span>
              <span className="rl-strip-zero">metadata: none · pixels untouched</span>
            </figure>
          ) : null}
        </Section>
      );
      continue;
    }
    if (s.id === "faq") {
      // The FAQ's aside gives the eye something to land on: the tool's own
      // before → after, in its field categories, with the formats it takes
      // and the privacy line. Approved tool strings only, no new copy.
      nodes.push(
        <Section
          key={s.id}
          id={s.id}
          title={s.title}
          lead={s.body ? inline(s.body) : undefined}
          aside={
            <div className="rl-faq-aside">
              <figure className="rl-strip" aria-label={t["tool.aria"]}>
                <span className="rl-strip-file">photo.jpg</span>
                <span className="rl-strip-tags">
                  {(["cat.exif", "cat.gps", "cat.xmp", "cat.c2pa", "cat.qt", "cat.software"] as const).map((k) => (
                    <span key={k} className="field-tag">
                      {t[k]}
                    </span>
                  ))}
                </span>
                <span className="rl-strip-arrow" aria-hidden="true">→</span>
                <span className="rl-strip-file">clean photo.jpg</span>
                <span className="rl-strip-zero">{t["tool.zeroChip"]}</span>
              </figure>
              <p className="ss-small ss-muted">{t["tool.dropFormats"]}</p>
              <p className="ss-small ss-muted">{t["tool.privacy"]}</p>
            </div>
          }>
          <Faq items={faq.map((f) => ({ question: f.question, answer: inline(f.answer), key: f.question }))} />
        </Section>
      );
      continue;
    }
    nodes.push(
      <Section key={s.id} id={s.id} title={s.title} lead={s.body ? inline(s.body) : undefined} />
    );
  }

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <HeroTool id="tool" title={c.h1} intro={c.heroText} examples={<SampleBench t={t} />}>
          <MetadataCleaner t={t} />
        </HeroTool>
        {nodes}
        <Closing
          title={t["closing.title"]}
          action={
            <a className="ss-primary" href="#tool">
              {t["closing.action"]}
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
