# Aiosell payload fixtures

`book.sample.json`, `modify.sample.json` and `cancel.sample.json` follow the
field names of the Reservation Book / Modify / Cancel webhooks documented at
https://apidocs.aiosell.com (codes adapted to the tests' room mapping). They
are not captured deliveries.

When the sandbox sends a real webhook, save it here as `book.sandbox.json`
(scrub guest PII and remove any `creditCard` block first) and run the tests
against it.
