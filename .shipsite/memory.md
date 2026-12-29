# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-29 · Brand name is Remove AI Labels, not Remove Al Labe. — why: Owner required the red-boxed brand and every matching misspelling to read Remove AI Labels. (from dijiang:turn_c1c8d2f414544b0b9cb6)

## Open issues
_(none yet)_

## Lessons
- 2026-12-27 · Guide pages (role "guide" in lib/site-config.json routes) render through components/native/registry.tsx; a new route needs a route entry with contentKey, role, navLabel, lastModified, index:true, a nav link, and a regist — why: Adding /remove-ai-label-and-metadata/ required registry.tsx to point at components/native/RemoveAiLabelGuidePage.tsx before the build could pass. (from run_73ac6d33-d02)
