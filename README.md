# Boknex Reader

[Developer portal](https://guillermopg89.github.io/boknex/portal/) ? [Browser demo](https://guillermopg89.github.io/boknex/)

Studio prepares local drafts and verifies signed packages. Upload and signing run separately on the publisher?s machine. Never upload private keys. The QR encoder under docs/portal is MIT licensed, see docs/portal/NOTICE.txt.

Independent preview for recipients of signed Boknex releases. Requires Node.js 24 and a private working directory on a filesystem with hard links. This package contains source code and tests. It includes no SDK, Android application, access credentials or hosted service.

## Verify the reader

Run **node --test test/boknex-reader.test.mjs** from this folder. No npm install is needed. The tests generate temporary keys and synthetic data. They exercise the command line and a simulated Sia read.

## Export a local release

Obtain the publisher's SPKI public key, project identifier and minimum acceptable sequence from a trusted source separate from the download. Keep the highest trusted sequence between runs. This reader does not store it. Protect the manifest because it may grant read access.

    node src/boknex-reader.mjs local manifest.json publisher.pem sample 2 104857600 verified.bin input.bin

The example allows a payload of at most 100 MiB. Replace sample, 2 and the file names with your own trusted settings. The destination must be new. A successful export prints the project, version, sequence, byte count and SHA-256. Check the intended platform before using any file. Nothing is installed or executed.

## Optional Sia transport

For an authorized network read only, provision @siafoundation/sia-storage version 0.2.0 separately in this folder's Node resolution path. Review its terms, deployment and dependencies separately. The optional module is loaded only in sia mode. The upstream account's traffic policy still applies. The byte limit covers the payload, not network overhead or retries.

    node src/boknex-reader.mjs sia manifest.json publisher.pem sample 2 104857600 verified.bin

Only https://sia.storage is accepted. No publisher credentials are requested. An interrupted read can retry within the same process. Restarting requires a new download. Never use a private signing key as input. Use a private, trusted directory with space for the output and 16 MiB of headroom.

## Alcance

Para verificar sin red, usa el modo local. Obtén la clave pública, el identificador de proyecto y la secuencia mínima por una vía de confianza. Mantén actualizada esa secuencia. El archivo de salida debe ser nuevo. El modo sia requiere instalar el SDK por separado y comprobar las condiciones de tráfico. Esta herramienta no instala programas ni acredita la seguridad del contenido firmado.

Apache-2.0. See LICENSE.

[Request review of a signed public release](REVIEW.md)
