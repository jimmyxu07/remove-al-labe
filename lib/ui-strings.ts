// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // Chrome
  "chrome.skip": "Skip to content",
  "chrome.primaryNav": "Primary",
  "chrome.home": "Remove AI Labels — start cleaning a file",

  // The metadata cleaner: input side
  "tool.aria": "AI label and metadata remover",
  "tool.dropTitle": "Drop a photo or video here",
  "tool.dropFormats": "JPEG, PNG, WebP, MP4 and MOV — up to 100 MB",
  "tool.choose": "Choose file",
  "tool.privacy": "Files never leave your device — the scan and the clean run in this tab.",
  "tool.fileLabel": "File",
  "tool.stageRead": "Reading the file…",
  "tool.stageScan": "Scanning metadata blocks…",
  "tool.stageClean": "Rewriting the file without its metadata…",
  "tool.stageRescan": "Re-scanning the cleaned file…",
  "tool.foundLine": "This file carries {count} metadata fields:",
  "tool.cleanNotReady": "Choose a file first",
  "tool.notReadyHint": "Pick a photo or video above — this turns solid when it is ready.",
  "tool.cleanReady": "Remove the label",
  "tool.cleaning": "Removing…",

  // The metadata cleaner: result side
  "tool.resultTitle": "Cleaned file",
  "tool.zeroChip": "0 fields",
  "tool.zeroLine": "Re-scan of the cleaned file: 0 metadata fields remain.",
  "tool.alreadyClean": "No removable metadata fields were found — this file is already clean.",
  "tool.download": "Download cleaned file",
  "tool.previewAlt": "Preview of your cleaned file",
  "tool.again": "Clean another file",

  // Errors (rendered beside the drop zone, file name stays visible)
  "tool.errorTooBig": "That file is over 100 MB. Compress it first and try again.",
  "tool.errorFormat": "That format is not supported yet. JPEG, PNG, WebP, MP4 and MOV are.",
  "tool.errorRead": "This file could not be read. It may be damaged or use an unusual layout.",

  // Metadata categories (the scan's tag strip)
  "cat.exif": "EXIF camera data",
  "cat.gps": "GPS coordinates",
  "cat.xmp": "XMP metadata",
  "cat.c2pa": "C2PA metadata",
  "cat.qt": "QuickTime metadata",
  "cat.software": "Software markers",

  // Sample bench (below the tool)
  "sample.kicker": "Sample",
  "sample.title": "The same tool on a sample file",
  "sample.note": "A small JPEG carrying EXIF, GPS and XMP test fields. Both scans below run in your browser with the real tool.",
  "sample.run": "Run the sample",
  "sample.running": "Running…",
  "sample.original": "Original file",
  "sample.cleaned": "Cleaned file",
  "sample.download": "Download the cleaned sample",
  "sample.intoTool": "Try this exact sample in the tool above",
  "sample.keep": "Your own file stays in the tool — the sample runs here.",

  // Contact form
  "contact.name": "Your name (optional)",
  "contact.email": "Your email",
  "contact.message": "Message",
  "contact.phName": "Alex",
  "contact.phMessage": "What do you need?",
  "contact.submit": "Send message",
  "contact.sending": "Sending…",
  "contact.ok": "Message sent. It lands in the site's own inbox and is read by the operator.",
  "contact.invalid": "Add your email and a short message.",
  "contact.fail": "The message could not be sent. Try again in a moment.",
  "contact.rate": "Too many messages right now. Try again in a minute.",

  // Email signup (footer and result). Collects only; no mail is sent until a sender is connected.
  "subscribe.label": "Email for updates",
  "subscribe.button": "Subscribe",
  "subscribe.sending": "Saving…",
  "subscribe.ok": "Saved. We will email you only after a sender is connected, and every note will include unsubscribe.",
  "subscribe.invalid": "Enter a valid email address.",
  "subscribe.fail": "Could not save that address. Try again in a moment.",

  // Closing action (the page ends back at the tool)
  "closing.title": "Remove the AI label from your next file",
  "closing.action": "Clean a file now",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
