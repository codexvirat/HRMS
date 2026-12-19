# Aiosell payload fixtures

`book.sample.json`, `modify.sample.json` and `cancel.sample.json` are
**constructed from Aiosell's public API docs**, not captured from a real
delivery. Open question §9.5: once the sandbox sends a real webhook, save it
here as `book.sandbox.json` (scrub guest PII first), compare field names
(especially `guest.*` and `rooms[].prices[].date`), and adjust
`aiosell.schema.ts` / the tests if they differ.
