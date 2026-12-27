// lib/metadata.ts — the scan-and-clean engine behind the tool.
//
// Pure functions over ArrayBuffers: no DOM, no network, no file ever leaves
// the visitor's device. components/native/MetadataCleaner.tsx drives them.
//
// What counts as a removable field, per category:
//   exif     — EXIF camera data (JPEG APP1 "Exif", PNG eXIf, WebP EXIF chunk)
//   gps      — GPS coordinates (EXIF GPS IFD, XMP GPS tags, QuickTime location)
//   xmp      — XMP metadata blocks (APP1 XMP, PNG text chunks, WebP XMP, ISO XMP/uuid)
//   c2pa     — C2PA Content Credentials (JPEG APP11/JUMBF, PNG caBX, ISO uuid JUMBF)
//   qt       — QuickTime metadata entries (ISO meta/ilst entries, udta boxes)
//   software — software markers (Photoshop/IPTC APP13, Adobe APP14, Ducky APP12,
//              JPEG comments, PNG tIME)
//
// Cleaning rewrites the file:
//   JPEG — metadata segments (APP1/APP11/APP12/APP13/APP14/COM) are dropped and
//          everything after the last EOI marker is truncated. Pixels untouched.
//   PNG/WebP — metadata chunks are dropped (colour chunks stay). WebP VP8X
//          EXIF/XMP flag bits are cleared.
//   MP4/MOV — metadata boxes (udta, meta, uuid, XMP) are replaced with `free`
//          boxes of the same size, so every chunk offset stays valid and the
//          video keeps playing exactly as before. The mdat is never touched.

export type MediaKind = "jpeg" | "png" | "webp" | "mp4" | "mov";
export type FieldCategory = "exif" | "gps" | "xmp" | "c2pa" | "qt" | "software";
export type ScanRow = { category: FieldCategory; count: number };
export type ScanResult = { kind: MediaKind; rows: ScanRow[]; total: number };

/** The site's stated limit everywhere (home copy, pricing, validation): 100 MB. */
export const MAX_BYTES = 100 * 1024 * 1024;

export const MIME: Record<MediaKind, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
  mov: "video/quicktime",
};

export class MetadataError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.name = "MetadataError";
    this.code = code;
  }
}

const CATEGORY_ORDER: FieldCategory[] = ["exif", "gps", "xmp", "c2pa", "qt", "software"];

/* ---------- small helpers ---------- */

function asciiAt(v: DataView, start: number, n: number): string {
  let s = "";
  const end = Math.min(start + n, v.byteLength);
  for (let i = start; i < end; i++) s += String.fromCharCode(v.getUint8(i));
  return s;
}

function slice(v: DataView, start: number, end: number): Uint8Array {
  return new Uint8Array(v.buffer.slice(start, end));
}

function concat(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

/* ---------- format detection ---------- */

export function detectKind(buf: ArrayBufferLike): MediaKind {
  if (buf.byteLength < 12) throw new MetadataError("too-small");
  const v = new DataView(buf);
  if (v.getUint8(0) === 0xff && v.getUint8(1) === 0xd8 && v.getUint8(2) === 0xff) return "jpeg";
  if (v.getUint8(0) === 0x89 && asciiAt(v, 1, 3) === "PNG") return "png";
  if (asciiAt(v, 0, 4) === "RIFF" && asciiAt(v, 8, 4) === "WEBP") return "webp";
  if (asciiAt(v, 4, 4) === "ftyp") {
    const brand = asciiAt(v, 8, 4);
    return brand.startsWith("qt") ? "mov" : "mp4";
  }
  throw new MetadataError("format");
}

/* ---------- EXIF / TIFF counting ---------- */

type Adder = (category: FieldCategory, n: number) => void;

/** Counts IFD entries. Returns the entry tags and the offset of the next IFD. */
function countIfd(v: DataView, le: boolean, ifdAbs: number, tiffStart: number): { count: number; tags: Map<number, number>; next: number } {
  if (ifdAbs + 2 > v.byteLength) return { count: 0, tags: new Map(), next: 0 };
  const n = v.getUint16(ifdAbs, le);
  if (n === 0 || n > 512) return { count: 0, tags: new Map(), next: 0 };
  const tags = new Map<number, number>();
  for (let e = 0; e < n; e++) {
    const entry = ifdAbs + 2 + e * 12;
    if (entry + 12 > v.byteLength) throw new MetadataError("exif");
    tags.set(v.getUint16(entry, le), entry);
  }
  const nextPtr = ifdAbs + 2 + n * 12;
  const next = nextPtr + 4 <= v.byteLength ? tiffStart + v.getUint32(nextPtr, le) : 0;
  return { count: tags.size, tags, next };
}

function pointerValue(v: DataView, le: boolean, entry: number, tiffStart: number): number {
  return tiffStart + v.getUint32(entry + 8, le);
}

function scanTiff(v: DataView, tiffStart: number, add: Adder): void {
  if (tiffStart + 8 > v.byteLength) return;
  const order = v.getUint16(tiffStart);
  if (order !== 0x4949 && order !== 0x4d4d) return;
  const le = order === 0x4949;
  const ifd0Rel = v.getUint32(tiffStart + 4, le);
  if (ifd0Rel < 8 || ifd0Rel > v.byteLength) return;
  const ifd0 = countIfd(v, le, tiffStart + ifd0Rel, tiffStart);
  let exifCount = ifd0.count;
  const exifPtr = ifd0.tags.get(0x8769);
  if (exifPtr !== undefined) {
    exifCount += countIfd(v, le, pointerValue(v, le, exifPtr, tiffStart), tiffStart).count;
  }
  const ifd1 = ifd0.next;
  if (ifd1 > tiffStart + 8) {
    exifCount += countIfd(v, le, ifd1, tiffStart).count;
  }
  const gpsPtr = ifd0.tags.get(0x8825);
  const gpsCount = gpsPtr !== undefined ? countIfd(v, le, pointerValue(v, le, gpsPtr, tiffStart), tiffStart).count : 0;
  if (exifCount > 0) add("exif", exifCount);
  if (gpsCount > 0) add("gps", gpsCount);
}

/* ---------- JPEG ---------- */

function classifyApp1(v: DataView, start: number, end: number, add: Adder): void {
  if (end - start >= 6 && asciiAt(v, start, 4) === "Exif") {
    scanTiff(v, start + 6, add);
    return;
  }
  const head = asciiAt(v, start, Math.min(end - start, 60));
  add("xmp", 1);
  if (/ns\.adobe\.com\/xap|<x:xmpmeta|<x:xmptk/.test(head)) {
    const body = asciiAt(v, start, Math.min(end - start, 4096));
    if (/GPSLatitude|GPSPosition|exif:GPS/.test(body)) add("gps", 1);
  }
}

// A marker worth resuming the walk at after unparsable bytes: the families
// this scanner knows (SOI, EOI, SOS, APPn, COM). Anything else is junk.
function plaus(m: number): boolean {
  return m === 0xd8 || m === 0xd9 || m === 0xda || m === 0xfe || (m >= 0xe0 && m <= 0xef);
}

function scanJpeg(v: DataView, len: number, add: Adder): void {
  let i = 2;
  while (i + 4 <= len) {
    if (v.getUint8(i) !== 0xff) {
      // Bytes no marker starts — junk padding, or an XMP packet appended
      // after the last EOI. Real files end this way: count the tail's XMP
      // packet, then hop to the next marker if one follows. Never reject.
      const xmpAt = (o: number) =>
        (v.getUint8(o) === 0x3c && v.getUint8(o + 1) === 0x3f && v.getUint8(o + 2) === 0x78 && v.getUint8(o + 3) === 0x70) ||
        (v.getUint8(o) === 0x3c && v.getUint8(o + 1) === 0x78 && v.getUint8(o + 2) === 0x3a && v.getUint8(o + 3) === 0x78);
      let t = i;
      while (t + 4 <= len && !xmpAt(t)) t++;
      if (t + 4 <= len) add("xmp", 1);
      let n = i;
      while (n + 1 < len && !(v.getUint8(n) === 0xff && plaus(v.getUint8(n + 1)))) n++;
      if (n + 1 >= len) break;
      i = n;
      continue;
    }
    const m = v.getUint8(i + 1);
    if (m === 0xff || m === 0xd8 || (m >= 0xd0 && m <= 0xd7)) {
      i += 2;
      continue;
    }
    if (m === 0xd9) {
      // EOI before any SOS (impossible in a well-formed file) — keep walking
      // past trailing data so appended metadata is still counted.
      i += 2;
      continue;
    }
    if (m === 0xda) {
      // Entropy-coded data. Jump to the first EOI after it, then keep
      // scanning so metadata appended after the image is counted too.
      let e = i;
      while (e + 2 <= len && !(v.getUint8(e) === 0xff && v.getUint8(e + 1) === 0xd9)) e++;
      i = e + 2;
      continue;
    }
    const segLen = (v.getUint8(i + 2) << 8) | v.getUint8(i + 3);
    if (segLen < 2 || i + 2 + segLen > len) throw new MetadataError("jpeg");
    if (m === 0xe1) classifyApp1(v, i + 4, i + 2 + segLen, add);
    else if (m === 0xeb) add("c2pa", 1); // APP11 — JUMBF (C2PA)
    else if (m === 0xed) add("software", 1); // APP13 — Photoshop/IPTC
    else if (m === 0xee) add("software", 1); // APP14 — Adobe
    else if (m === 0xec) add("software", 1); // APP12 — Ducky
    else if (m === 0xfe) add("software", 1); // COM — comment
    i += 2 + segLen;
  }
}

function lastEoi(v: DataView, len: number): number {
  for (let i = len - 2; i >= 2; i--) {
    if (v.getUint8(i) === 0xff && v.getUint8(i + 1) === 0xd9) return i;
  }
  return -1;
}

function cleanJpeg(v: DataView, len: number): Uint8Array {
  const eoi = lastEoi(v, len);
  if (eoi < 0) throw new MetadataError("jpeg");
  const parts: Uint8Array[] = [new Uint8Array([0xff, 0xd8])];
  let i = 2;
  let sawSos = false;
  while (i + 4 <= len) {
    if (v.getUint8(i) !== 0xff) throw new MetadataError("jpeg");
    const m = v.getUint8(i + 1);
    if (m === 0xff || m === 0xd8 || (m >= 0xd0 && m <= 0xd7)) {
      i += 2;
      continue;
    }
    if (m === 0xda) {
      // Copy the scan header + entropy data + EOI verbatim.
      parts.push(slice(v, i, eoi + 2));
      sawSos = true;
      break;
    }
    const segLen = (v.getUint8(i + 2) << 8) | v.getUint8(i + 3);
    if (segLen < 2 || i + 2 + segLen > len) throw new MetadataError("jpeg");
    const drop = m === 0xe1 || m === 0xeb || m === 0xec || m === 0xed || m === 0xee || m === 0xfe;
    if (!drop) parts.push(slice(v, i, i + 2 + segLen));
    i += 2 + segLen;
  }
  if (!sawSos) parts.push(slice(v, Math.max(eoi, 2), eoi + 2));
  return concat(parts);
}

/* ---------- PNG ---------- */

const PNG_DROP = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "caBX", "tIME"]);

function scanPng(v: DataView, len: number, add: Adder): void {
  let off = 8;
  while (off + 12 <= len) {
    const clen = v.getUint32(off);
    if (clen > len - off - 12 || clen > 0x7fffffff) throw new MetadataError("png");
    const type = asciiAt(v, off + 4, 4);
    if (type === "eXIf") scanTiff(v, off + 8, add);
    else if (type === "tEXt" || type === "zTXt" || type === "iTXt") add("xmp", 1);
    else if (type === "caBX") add("c2pa", 1);
    else if (type === "tIME") add("software", 1);
    off += 12 + clen;
  }
}

function cleanPng(v: DataView, len: number): Uint8Array {
  const parts: Uint8Array[] = [slice(v, 0, 8)];
  let off = 8;
  while (off + 12 <= len) {
    const clen = v.getUint32(off);
    if (clen > len - off - 12 || clen > 0x7fffffff) throw new MetadataError("png");
    const type = asciiAt(v, off + 4, 4);
    const total = 12 + clen;
    if (!PNG_DROP.has(type)) parts.push(slice(v, off, off + total));
    off += total;
  }
  return concat(parts);
}

/* ---------- WebP ---------- */

function scanWebp(v: DataView, len: number, add: Adder): void {
  const riffSize = Math.min(v.getUint32(4, true), len - 8);
  const end = 8 + riffSize;
  let off = 12;
  while (off + 8 <= end) {
    const type = asciiAt(v, off, 4);
    const clen = v.getUint32(off + 4, true);
    if (off + 8 + clen > end) throw new MetadataError("webp");
    if (type === "EXIF") scanTiff(v, off + 8, add);
    else if (type === "XMP ") add("xmp", 1);
    off += 8 + clen + (clen & 1);
  }
}

function cleanWebp(v: DataView, len: number): Uint8Array {
  const riffSize = Math.min(v.getUint32(4, true), len - 8);
  const end = 8 + riffSize;
  const parts: Uint8Array[] = [slice(v, 0, 12)];
  let vp8xIn = -1;
  let off = 12;
  while (off + 8 <= end) {
    const type = asciiAt(v, off, 4);
    const clen = v.getUint32(off + 4, true);
    if (off + 8 + clen > end) throw new MetadataError("webp");
    const total = 8 + clen + (clen & 1);
    if (type === "EXIF" || type === "XMP ") {
      // drop
    } else {
      if (type === "VP8X") vp8xIn = parts.length;
      parts.push(slice(v, off, off + total));
    }
    off += total;
  }
  const out = concat(parts);
  if (vp8xIn >= 0) {
    // Find the VP8X chunk inside the rebuilt file and clear its EXIF (0x08)
    // and XMP (0x04) presence flags.
    for (let i = 12; i + 12 <= out.length; i++) {
      if (out[i] === 0x56 && out[i + 1] === 0x50 && out[i + 2] === 0x38 && out[i + 3] === 0x58) {
        out[i + 8] &= ~0x0c;
        break;
      }
    }
  }
  return out;
}

/* ---------- MP4 / MOV (ISO BMFF) ---------- */

type Box = { type: string; start: number; end: number; body: number };

function boxAt(v: DataView, off: number): Box | null {
  if (off + 8 > v.byteLength) return null;
  let size = v.getUint32(off);
  const type = asciiAt(v, off + 4, 4);
  let head = 8;
  if (size === 1) {
    if (off + 16 > v.byteLength) return null;
    size = v.getUint32(off + 8) * 4294967296 + v.getUint32(off + 12);
    head = 16;
  } else if (size === 0) {
    size = v.byteLength - off;
  }
  if (size < head || off + size > v.byteLength || size > 0x7fffffff) return null;
  if (!/^[\x20-\x7e\xa9]{4}$/.test(type)) return null;
  return { type, start: off, end: off + size, body: off + head };
}

const ISO_DROP = new Set(["meta", "udta", "uuid", "XMP ", "XMP", "Chpl"]);

function looksLikeBox(v: DataView, off: number, limit: number): boolean {
  if (off + 8 > limit) return false;
  const size = v.getUint32(off);
  return size >= 8 && off + size <= limit;
}

function scanMetaContainer(v: DataView, start: number, end: number, add: Adder): void {
  // `meta` is a full box: version/flags (4 bytes) precede its children in
  // ISO files; some QuickTime writers omit them. Detect which layout is here.
  let off = looksLikeBox(v, start + 4, end) ? start + 4 : start;
  let qtCount = 0;
  let xmpSeen = false;
  while (off + 8 <= end) {
    const b = boxAt(v, off);
    if (!b || b.end > end) break;
    if (b.type === "ilst") {
      let io = b.body;
      while (io + 8 <= b.end) {
        const c = boxAt(v, io);
        if (!c || c.end > b.end) break;
        qtCount++;
        io = c.end;
      }
    } else if (b.type === "XMP " || b.type === "XMP") {
      xmpSeen = true;
    }
    off = b.end;
  }
  if (qtCount > 0) add("qt", qtCount);
  if (xmpSeen) add("xmp", 1);
  const hay = asciiAt(v, start, Math.min(end - start, 65536));
  if (/location\.ISO6709|com\.apple\.quicktime\.location|@xyz/i.test(hay)) add("gps", 1);
}

function classifyUuid(v: DataView, start: number, end: number, add: Adder): void {
  const hay = asciiAt(v, start, Math.min(end - start, 8192));
  if (/jumb|c2pa|claim/i.test(hay)) add("c2pa", 1);
  else add("xmp", 1);
}

function walkIso(v: DataView, start: number, end: number, add: Adder, depth: number): void {
  if (depth > 5) return;
  let off = start;
  while (off + 8 <= end) {
    const b = boxAt(v, off);
    if (!b || b.end > end) break;
    if (b.type === "moov" || b.type === "udta") walkIso(v, b.body, b.end, add, depth + 1);
    else if (b.type === "meta") scanMetaContainer(v, b.body, b.end, add);
    else if (b.type === "uuid") classifyUuid(v, b.body, b.end, add);
    else if (b.type === "XMP " || b.type === "XMP") add("xmp", 1);
    off = b.end;
  }
}

function scanIso(v: DataView, len: number, add: Adder): void {
  walkIso(v, 0, len, add, 0);
}

function freeBox(total: number): Uint8Array {
  const u = new Uint8Array(total);
  const dv = new DataView(u.buffer);
  if (total >= 8) {
    dv.setUint32(0, total);
    u.set([0x66, 0x72, 0x65, 0x65], 4); // "free"
  }
  return u;
}

function isoBoxHeader(type: string, size: number): Uint8Array {
  const head = new Uint8Array(8);
  const dv = new DataView(head.buffer);
  dv.setUint32(0, size);
  for (let i = 0; i < 4 && i < type.length; i++) head[4 + i] = type.charCodeAt(i) & 0xff;
  return head;
}

function rebuildIsoContainer(v: DataView, start: number, end: number, type: string): Uint8Array {
  const inner: Uint8Array[] = [];
  let off = start;
  while (off + 8 <= end) {
    const b = boxAt(v, off);
    if (!b || b.end > end) break;
    if (ISO_DROP.has(b.type)) inner.push(freeBox(b.end - b.start));
    else if (b.type === "moov") inner.push(rebuildIsoContainer(v, b.start, b.end, "moov"));
    else inner.push(slice(v, b.start, b.end));
    off = b.end;
  }
  if (off < end) inner.push(slice(v, off, end));
  const body = concat(inner);
  return concat([isoBoxHeader(type, 8 + body.length), body]);
}

function cleanIso(v: DataView, len: number): Uint8Array {
  const parts: Uint8Array[] = [];
  let off = 0;
  while (off + 8 <= len) {
    const b = boxAt(v, off);
    if (!b) {
      parts.push(slice(v, off, len));
      break;
    }
    if (ISO_DROP.has(b.type)) parts.push(freeBox(b.end - b.start));
    else if (b.type === "moov") parts.push(rebuildIsoContainer(v, b.start, b.end, "moov"));
    else parts.push(slice(v, b.start, b.end));
    off = b.end;
  }
  return concat(parts);
}

/* ---------- public API ---------- */

export function scanMetadata(buf: ArrayBufferLike): ScanResult {
  const kind = detectKind(buf);
  const v = new DataView(buf);
  const len = buf.byteLength;
  const counts = new Map<FieldCategory, number>();
  const add: Adder = (category, n) => counts.set(category, (counts.get(category) ?? 0) + n);
  if (kind === "jpeg") scanJpeg(v, len, add);
  else if (kind === "png") scanPng(v, len, add);
  else if (kind === "webp") scanWebp(v, len, add);
  else scanIso(v, len, add);
  const rows = CATEGORY_ORDER.filter((c) => (counts.get(c) ?? 0) > 0).map((c) => ({ category: c, count: counts.get(c) as number }));
  return { kind, rows, total: rows.reduce((s, r) => s + r.count, 0) };
}

export function cleanMetadata(buf: ArrayBufferLike): { bytes: Uint8Array<ArrayBuffer>; kind: MediaKind } {
  const kind = detectKind(buf);
  const v = new DataView(buf);
  const len = buf.byteLength;
  // Every branch builds its output with new Uint8Array(plain ArrayBuffer); the
  // cast records that guarantee so bytes is a valid BlobPart at the call sites.
  const bytes = (kind === "jpeg" ? cleanJpeg(v, len) : kind === "png" ? cleanPng(v, len) : kind === "webp" ? cleanWebp(v, len) : cleanIso(v, len)) as unknown as Uint8Array<ArrayBuffer>;
  return { bytes, kind };
}

/** photo.jpg → photo-clean.jpg (the tool's stated download name pattern). */
export function cleanedName(name: string): string {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot) : "";
  const base = dot > 0 ? name.slice(0, dot) : name;
  return `${base}-clean${ext}`;
}
