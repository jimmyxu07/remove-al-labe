"use client";

// The tool: pick a photo or video, see every metadata field it carries, remove
// the lot, re-scan to zero, download. Everything runs in the browser on the
// file the visitor chose; nothing is uploaded. The engine is lib/metadata.ts.
//
// DOM contract (what QA and the event kit drive):
// - the tool's own section carries data-capability="strip-ai-metadata" and
//   data-operation="file-transform" (the declared capability surface), plus
//   data-state (idle | working | success | error) and data-error on error;
// - the file input lives inside the drop zone's Choose-file label;
// - the primary button is a real <button> (aria-disabled, never disabled,
//   while not ready or working);
// - the ledger/result wrapper carries data-tool-output once there is content;
// - the download link is an <a download> with data-tool-download=<kind>;
// - the sample bench below the tool is marked data-shipsite-sample and its
//   "open in the tool" button dispatches rl-load-sample, which this component
//   answers by loading that exact file into the tool.

import { useCallback, useEffect, useRef, useState } from "react";
import { Dropzone, PrimaryAction } from "@/components/Layout";
import { SiteEvents } from "@/components/SiteEvents";
import { SubscribeForm } from "@/components/site/SubscribeForm";
import {
  cleanMetadata,
  cleanedName,
  MAX_BYTES,
  MetadataError,
  scanMetadata,
  type MediaKind,
  type ScanResult,
} from "@/lib/metadata";
import { uiStringsFor } from "@/lib/ui-strings";

type Strs = ReturnType<typeof uiStringsFor>;

const ACCEPT = "image/jpeg,image/png,image/webp,video/mp4,video/quicktime,.mov";
const KIND_MIME: Record<MediaKind, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
  mov: "video/quicktime",
};
const CAT_KEY: Record<string, string> = {
  exif: "cat.exif",
  gps: "cat.gps",
  xmp: "cat.xmp",
  c2pa: "cat.c2pa",
  qt: "cat.qt",
  software: "cat.software",
};

const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;
const frame = () => new Promise<void>((r) => setTimeout(r, 60));

type Run = {
  file: File;
  name: string;
  scan: ScanResult | null;
  cleaned: { url: string; name: string; size: number; scan: ScanResult } | null;
};

export function MetadataCleaner({ t }: { t: Strs }) {
  const [run, setRun] = useState<Run | null>(null);
  const [state, setState] = useState<"idle" | "working" | "success" | "error">("idle");
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<{ code: string; text: string } | null>(null);
  const [errorName, setErrorName] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(
    async (file: File) => {
      setError(null);
      setErrorName(file.name);
      setRun((prev) => {
        if (prev?.cleaned) URL.revokeObjectURL(prev.cleaned.url);
        return null;
      });
      setState("idle");
      setStage(null);
      if (file.size > MAX_BYTES) {
        setError({ code: "too_large", text: t["tool.errorTooBig"] });
        setState("error");
        return;
      }
      try {
        const buf = await file.arrayBuffer();
        const scan = scanMetadata(buf);
        setRun({ file, name: file.name, scan, cleaned: null });
        setError(null);
      } catch (e) {
        const format = e instanceof MetadataError && e.code === "format";
        setError({ code: format ? "unsupported_format" : "read_failed", text: format ? t["tool.errorFormat"] : t["tool.errorRead"] });
        setState("error");
      }
    },
    [t]
  );

  useEffect(() => {
    const onSample = (ev: Event) => {
      const file = (ev as CustomEvent<{ file?: File }>).detail?.file;
      if (file) void load(file);
    };
    window.addEventListener("rl-load-sample", onSample);
    return () => window.removeEventListener("rl-load-sample", onSample);
  }, [load]);

  const runClean = useCallback(async () => {
    if (!run?.scan || run.cleaned || state === "working") return;
    setError(null);
    setState("working");
    setStage("tool.stageClean");
    await frame();
    try {
      const buf = await run.file.arrayBuffer();
      const out = cleanMetadata(buf);
      setStage("tool.stageRescan");
      await frame();
      const exact = out.bytes.buffer.slice(out.bytes.byteOffset, out.bytes.byteOffset + out.bytes.byteLength);
      const after = scanMetadata(exact);
      const url = URL.createObjectURL(new Blob([out.bytes], { type: KIND_MIME[out.kind] }));
      setRun((r) => (r ? { ...r, cleaned: { url, name: cleanedName(r.name), size: out.bytes.byteLength, scan: after } } : r));
      setStage(null);
      setState("success");
    } catch (e) {
      setStage(null);
      const format = e instanceof MetadataError && e.code === "format";
      setError({ code: format ? "unsupported_format" : "read_failed", text: format ? t["tool.errorFormat"] : t["tool.errorRead"] });
      setState("error");
    }
  }, [run, state, t]);

  const again = useCallback(() => {
    setRun((prev) => {
      if (prev?.cleaned) URL.revokeObjectURL(prev.cleaned.url);
      return null;
    });
    setError(null);
    setErrorName(null);
    setStage(null);
    setState("idle");
    if (inputRef.current) inputRef.current.value = "";
    inputRef.current?.focus();
  }, []);

  const primaryPress = useCallback(() => {
    if (state === "working" || !run?.scan || run.cleaned) {
      // Not ready: the press still answers — it points at the empty input.
      inputRef.current?.click();
      return;
    }
    void runClean();
  }, [run, state, runClean]);

  const ready = Boolean(run?.scan && run.scan.total > 0 && !run.cleaned);
  const working = state === "working";
  const image = run?.scan && ["jpeg", "png", "webp"].includes(run.scan.kind);
  const nameLine = (name: string, size?: number) => (
    <p className="ss-file-name ss-small">
      {name}
      {size !== undefined ? ` · ${mb(size)}` : ""}
    </p>
  );

  const input = (
    <div className="rl-in">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) void load(f);
        }}
      >
        <Dropzone
          over={over}
          file={
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void load(f);
                e.target.value = "";
              }}
            />
          }
          choose={t["tool.choose"]}
        >
          <p className="ss-drop-title">{t["tool.dropTitle"]}</p>
          <p className="ss-small ss-muted">{t["tool.dropFormats"]}</p>
        </Dropzone>
      </div>
      {run ? nameLine(run.name, run.file.size) : errorName ? nameLine(errorName) : null}
      {error ? (
        <p className="rl-error" role="alert" data-error-code={error.code}>
          {error.text}
        </p>
      ) : null}
      {run?.scan && !run.cleaned ? (
        <PrimaryAction aria-disabled={working ? "true" : undefined} onClick={primaryPress} data-jtbd-action="strip-ai-metadata">
          {working ? t["tool.cleaning"] : t["tool.cleanReady"]}
        </PrimaryAction>
      ) : !run ? (
        <PrimaryAction hint={t["tool.notReadyHint"]} aria-disabled="true" onClick={primaryPress} data-jtbd-action="strip-ai-metadata">
          {t["tool.cleanNotReady"]}
        </PrimaryAction>
      ) : null}
      {stage ? (
        <p className="rl-stage">
          <span>{t[stage]}</span>
          <span className="rl-prog" role="progressbar" aria-label={t[stage]}>
            <i />
          </span>
        </p>
      ) : null}
      <p className="ss-small ss-muted rl-privacy">{t["tool.privacy"]}</p>
    </div>
  );

  let result: React.ReactNode = null;
  if (run?.scan) {
    if (run.cleaned) {
      result = (
        <div data-tool-output="">
          <div className="rl-filecard rl-rise">
            {image ? <img src={run.cleaned.url} alt={t["tool.previewAlt"]} /> : null}
            <p className="rl-zero">{t["tool.zeroChip"]}</p>
            <p>{t["tool.zeroLine"]}</p>
            <p className="ss-small rl-meta">
              {run.name} · {mb(run.file.size)} → {run.cleaned.name} · {mb(run.cleaned.size)}
            </p>
            <div className="ss-cluster">
              <a className="rl-download" href={run.cleaned.url} download={run.cleaned.name} data-tool-download={run.scan.kind}>
                {t["tool.download"]}
              </a>
              <button type="button" className="ss-text-action" onClick={again}>
                {t["tool.again"]}
              </button>
            </div>
            <SubscribeForm t={t} id="result-subscribe" />
          </div>
        </div>
      );
    } else if (run.scan.total === 0) {
      result = (
        <div data-tool-output="">
          <p className="rl-zero">{t["tool.zeroChip"]}</p>
          <p>{t["tool.alreadyClean"]}</p>
          <button type="button" className="ss-text-action" onClick={again}>
            {t["tool.again"]}
          </button>
        </div>
      );
    } else {
      result = (
        <div data-tool-output="">
          <p>{t["tool.foundLine"].replace("{count}", String(run.scan.total))}</p>
          <div className="rl-tags">
            {run.scan.rows.map((row, i) => (
              <span key={row.category} className={`field-tag rl-tag-in${working ? " removed" : ""}`} style={{ animationDelay: `${i * 90}ms` }}>
                {t[CAT_KEY[row.category] ?? "cat.software"]} <b>×{row.count}</b>
              </span>
            ))}
          </div>
        </div>
      );
    }
  }

  return (
    <section
      id="cleaner"
      aria-label={t["tool.aria"]}
      className="ss-tool"
      data-capability="strip-ai-metadata"
      data-operation="file-transform"
      data-state={state}
      data-error={state === "error" ? error?.code : undefined}
    >
      <SiteEvents />
      {input || result ? (
        <div className="ss-tool-body" data-split={input && result ? "" : undefined}>
          {input ? <div className="ss-tool-part">{input}</div> : null}
          {result ? <div className="ss-tool-part">{result}</div> : null}
        </div>
      ) : null}
    </section>
  );
}
