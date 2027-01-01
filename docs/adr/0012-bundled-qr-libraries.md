# 0012. Draw and read QR codes with bundled libraries

- **Status:** Accepted
- **Date:** 2027-01-01

## Context

Pairing needs both phones to draw and read QR codes, possibly on Wi-Fi without internet. The pairing spike found that Safari on iPhone has the browser's own QR reader off by default.

## Decision

Use `qrcode-generator` (MIT) to draw codes and `jsqr` (Apache-2.0) to read them. Both are part of the page's main script, not loaded later.

## Alternatives considered

- **The browser's own reader, with a library as fallback:** faster where it exists, but two readers to test.
- **Loading the libraries only when pairing:** a smaller first page, but the download fails if the phone has moved to Wi-Fi without internet.

## Consequences

- These are the app's first runtime dependencies.
- The main script grows from 35 kB to 218 kB, or 13 kB to 78 kB compressed, measured when two-phone play was added. Most of it is `jsqr`.
- If browsers settle on a built-in reader, `jsqr` can go.
