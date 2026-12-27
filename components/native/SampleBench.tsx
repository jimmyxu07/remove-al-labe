"use client";

// The sample bench: the site's own sample photo — a real JPEG carrying EXIF
// (camera + dates), a GPS IFD and an XMP packet, generated for this site —
// run through the real engine, here on the page. Marked data-shipsite-sample
// so its runs stay out of the tool's own task metrics. "Open it in the tool"
// hands the exact same bytes to the tool above without touching the
// visitor's own file until they choose to.

import { useCallback, useEffect, useRef, useState } from "react";
import { cleanMetadata, scanMetadata, type ScanResult } from "@/lib/metadata";
import { uiStringsFor } from "@/lib/ui-strings";

type Strs = ReturnType<typeof uiStringsFor>;

const SRC = "/samples/ai-label-sample.jpg";
const CAT_KEY: Record<string, string> = {
  exif: "cat.exif",
  gps: "cat.gps",
  xmp: "cat.xmp",
  c2pa: "cat.c2pa",
  qt: "cat.qt",
  software: "cat.software",
};

export function SampleBench({ t }: { t: Strs }) {
  const [before, setBefore] = useState<ScanResult | null>(null);
  const [after, setAfter] = useState<ScanResult | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState(false);
  const buf = useRef<ArrayBuffer | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(SRC);
        const b = await res.arrayBuffer();
        if (!alive) return;
        buf.current = b;
        setBefore(scanMetadata(b));
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const runSample = useCallback(async () => {
    if (!buf.current || running) return;
    setRunning(true);
    const out = cleanMetadata(buf.current);
    const afterScan = scanMetadata(out.bytes.buffer.slice(out.bytes.byteOffset, out.bytes.byteOffset + out.bytes.byteLength));
    setAfter(afterScan);
    setUrl(URL.createObjectURL(new Blob([out.bytes], { type: "image/jpeg" })));
    setRunning(false);
  }, [running]);

  const intoTool = useCallback(() => {
    if (!buf.current) return;
    const file = new File([buf.current], "ai-label-sample.jpg", { type: "image/jpeg" });
    window.dispatchEvent(new CustomEvent("rl-load-sample", { detail: { file } }));
    document.getElementById("cleaner")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const tags = (scan: ScanResult, struck: boolean) => (
    <div className="rl-tags">
      {scan.rows.map((row) => (
        <span key={row.category} className={`field-tag${struck ? " removed" : ""}`}>
          {t[CAT_KEY[row.category] ?? "cat.software"]} <b>×{row.count}</b>
        </span>
      ))}
    </div>
  );

  return (
    <section className="rl-sample" data-shipsite-sample="" data-product-demo="public-sample" aria-label={t["sample.title"]}>
      <h2>{t["sample.title"]}</h2>
      {failed ? (
        <p className="ss-small ss-muted">{t["sample.note"]}</p>
      ) : (
        <div className="rl-sample-grid">
          <figure className="rl-sample-panel">
            <figcaption>{t["sample.original"]}</figcaption>
            <img src={SRC} alt="The sample photo as it ships here, before any clean." width={360} height={224} />
            {before ? (
              <>
                <p>{t["tool.foundLine"].replace("{count}", String(before.total))}</p>
                {tags(before, false)}
              </>
            ) : (
              <p className="ss-small ss-muted">{t["sample.running"]}</p>
            )}
          </figure>
          <div className="rl-sample-panel" data-demo-result="">
            <h3>{t["sample.cleaned"]}</h3>
            {after && url ? (
              <>
                <p className="rl-zero">{t["tool.zeroChip"]}</p>
                <p>{t["tool.zeroLine"]}</p>
                <div className="ss-cluster">
                  <a className="rl-download" href={url} download="ai-label-sample-clean.jpg" data-tool-download="jpeg">
                    {t["sample.download"]}
                  </a>
                </div>
                <p className="ss-small ss-muted">{t["sample.keep"]}</p>
              </>
            ) : (
              <>
                <p className="ss-small ss-muted">{t["sample.note"]}</p>
                <div className="ss-cluster">
                  <button type="button" className="ss-secondary" data-demo-sample="" onClick={() => void runSample()}>
                    {running ? t["sample.running"] : t["sample.run"]}
                  </button>
                  <button type="button" className="ss-text-action" onClick={intoTool}>
                    {t["sample.intoTool"]}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
