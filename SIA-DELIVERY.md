# Boknex Reader · Sia delivery check

28 December 2026 · Independent project · First-party test

[Download from Sia](https://guillermopg89.github.io/boknex/catalogo/reader-sia.html) · [Compare with the HTTPS copy](https://guillermopg89.github.io/boknex/catalogo/)

## What was measured

| Field | Observation |
| --- | --- |
| Release | Boknex Reader 1.0.2, sequence 3 |
| File | Boknex-Reader-1.0.2.html |
| Size | 7,962 bytes |
| SHA-256 | `439620c64861f719a562bfd2b4d80d720849e2d875f1d899f0a879a857eaf07e` |
| Public share | One dedicated read-only object, 40 MiB of logical quota |
| Access expiry | 25 June 2027, 12:43 UTC |

A local Chrome session ran Studio’s publishArtifact with the browser SDK, using an already authorized test account. The test uploaded the file, fetched the shared bytes and verified the Ed25519 signature. Revocation and deletion restored the original quota. This bypassed first-time account registration.

The public copy was uploaded separately with the native SDK. Its dedicated read capability is intentionally public. The operator signed a route binding it to the approved catalog release. The browser checks the catalog, publisher and route signatures, then verifies the length and digest of the bytes received directly from Sia before offering a file. The Sia button never substitutes HTTPS bytes on failure. HTTPS is a separate choice.

## Independent reproduction

1. Open the Sia link in a fresh browser without signing into Sia. Choose **Download via Sia**. The browser loads the integrity-pinned SDK from jsDelivr.
2. Download the same release through the ordinary catalog button. Compare both SHA-256 values with the table before opening either file.
3. In a checkout with Node.js 24 run `node --test test/reader-route.test.mjs` to check tampering, expiry, truncation and the catalog copy. These automated tests use local fixtures.

This checks a small first-party release. It does not measure external adoption, sustained traffic or a 20 GiB browser upload. Before expiry, renew or retire the route, test anonymous retrieval again and remove any unused pinned copy.

## Separate 20 GiB browser test · 28 December 2026

A local Chrome instance used the browser publisher with an existing Sia test account and a synthetic zero-filled file. A previous attempt stopped before completion. The successful run restarted from zero with three buffered slabs. The public form defaults to one. This was an internal capacity test, not an external deployment or a browser restart recovery test.

| Check | Result |
| --- | --- |
| Source and verified readback | 21,474,836,480 bytes |
| SHA-256 | `6cb118a8f8b3c19385874297e291dcbcdf3a9837ba1ca7b00ace2491adbff551` |
| Upload | 31 min 17.4 s |
| Readback and verification | 16 min 28.9 s |
| Total including preparation and cleanup | 51 min 1 s |
| Signature and expected digest | Both verified |
| Cleanup | Test share revoked and object deleted |
| Available account storage | 39,346,467,840 bytes before and after |

## Bobak Pro · public Android archive

[Version 1.0.22](https://github.com/guillermopg89/bobak-pro-releases/releases/tag/v1.0.22) · Android 8 or later · arm64-v8a · 32,742,515 bytes. Keep newer installations. This first-party test uses a separate public read-only share and leaves the private channel unchanged. The share uses 40 MiB of logical storage and expires 24 June 2027 at 12:00 UTC.

[Download via Sia](https://guillermopg89.github.io/boknex/catalogo/reader-sia.html?app=guillermopg89%2Fbobak-pro-releases) · [Third-party notices and sources](https://github.com/guillermopg89/bobak-pro-releases/releases/download/v1.0.22/third-party-sources-and-licenses.zip)

- SHA-256 3dd39fa1795a49826b1d7d95215fd50d6e9fcd47bd948ea255ccf459ad6647ee
- Android certificate SHA-256 c8415bc1d939dfbcf5e2022c4874495a09dea11dcc97232b281545be159102f9

The operator exception applies only to the reviewed receipt, publisher fingerprint, current listing and exact file hash. New APKs still require separate review.
