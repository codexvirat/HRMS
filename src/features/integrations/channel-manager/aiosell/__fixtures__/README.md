# Aiosell payload fixtures

- `book.sandbox.json` — a **real** reservation returned by the Aiosell sandbox
  (`/data` fetch, type `reservation`), with guest names replaced. Note the real
  shape carries extra fields the docs don't show (`prices[].tax`,
  `amount.otaToPayHotel`, `netOfCommission*`, `companyDetails`, …) and many
  nulls — the schema keeps them via passthrough.
- `book.sample.json`, `modify.sample.json`, `cancel.sample.json` follow the
  documented webhook fields (https://apidocs.aiosell.com), adapted to the
  tests' room mapping.

Never commit a payload with a `creditCard` block or real guest PII.
