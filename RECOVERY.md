# Recover Boknex without GitHub Pages

Keep one trusted copy of **Boknex-Start.html** on a USB drive, in your downloads folder or on another device. Share that file directly with a trusted recipient. It contains the browser's Sia SDK and signed-channel trust anchors. You do not need a GitHub account or a Sia account to receive the files.

## Save the first copy now

For the Android 1.0.25 / Portable 1.0.34 release (2027-01-02), the launcher is 2838237 bytes:

```
660d25da9211efe515322f42f3cf8c9955b65007a2d6830bc493679c3087e4de  Boknex-Start.html
```

Obtain the checksum independently from the file or a sender you already trust. A checksum delivered with an untrusted executable does not establish its authenticity. Use the checksum for this specific release, not to reject a legitimate later release with a different trusted checksum.

Windows PowerShell:

```powershell
Get-FileHash .\Boknex-Start.html -Algorithm SHA256
```

macOS / Linux:

```sh
shasum -a 256 Boknex-Start.html
```

## Restore on a second device

1. Open the trusted local HTML file in current Chrome.
2. Select **Android** to save the verified installer or **Portable** to save the complete desktop ZIP. The launcher checks the pinned signing identity, project, release sequence, expiry, declared size and SHA-256 before offering the download.
3. For Portable, unzip into a new directory. You will find another copy of the launcher, the included signed Android APK, and the local Studio and catalog. Keep the launcher for the next recovery.
4. With Node.js 24 already installed, double-click `Start Boknex.cmd` on Windows, or run `node src/local-studio.mjs` from the extracted directory. Open `http://127.0.0.1:4176/boknex/catalogo/`. Use the catalog to find apps and open Studio to try the publishing workflow.
5. The recipient chooses whether to install an Android APK. Restoring Portable does not install or run the APK.

Published test baseline (2027-01-02; newer versions may exist):

| Artifact | Sequence | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| Boknex-1.0.24.apk | 25 | 956870 | `59b64d967af2b2386844c2f667ad2aeee3d0c454d3ad2aa31fa08d9e0cacc60d` |
| Boknex-Portable-1.0.33.zip | 24 | 3199440 | `d2188ee944d2e462b04943eab9ca7ed1dbffc2883c378846de8a26987d9dce6e` |
| TriNab-0.1.94.apk (public catalog) | 95 | 5631501 | `73f3d036aefb86a13640b69f8cb1b901245a5a4b531cac570aecd5f32f6c1e9d` |

The exact Android and Portable manifests expire 2027-06-24 12:00 UTC, and this TriNab manifest expires 2027-02-01 12:00 UTC. Newer manifests may supersede them. The launcher rejects stale, conflicting or invalid releases. After expiry, obtain the current trusted launcher or a renewed release from the publisher; do not turn off validation.

## What this does and does not decentralize

Boknex independently verifies signed releases. Its Sia path does not need the hosted GitHub Pages UI, external JS CDN or package registry after the initial trusted launcher and required local runtime are available. The [Sia read-only sharing key SDK](https://devs.sia.storage/docs/recipes/share-with-a-sharing-key) allows a recipient to retrieve encrypted distributed files without the publisher's account credentials.

The current implementation uses the hosted `sia.storage` indexer to coordinate retrieval from Sia storage hosts. Internet access, that indexer and sufficient reachable hosts remain required. If the indexer is unavailable, the current client cannot recover a fresh copy; Sia's [deployment model](https://devs.sia.storage/docs/quickstart) supports self-hosting in principle, not yet as an automatic interchangeable fallback in Boknex. The first trusted launcher must also reach you somehow. This is GitHub-independent artifact recovery, not anonymous trustless bootstrap, offline recovery of missing files, decentralized code hosting, or proof of permanent availability.

Keep publisher signing keys and any encrypted publisher backup separate; no private key, account backup or application key belongs in a public recovery kit. GitHub remains an optional web host, a source code repository, and the current feedback destination. Never bypass signature or expiry verification to restore a release.

## Reproduce the recovery check (developers)

From a trusted checkout whose release constants and README match the launcher you want to verify, with Node.js 24 and Chrome installed, run:

```sh
node src/check-sia-recovery.mjs --report recovery-receipt.json
```

Set `CHROME_PATH` when needed. The check starts a fresh browser profile with DNS restricted to Sia's indexer/host domain, rejects GitHub, jsDelivr and example.com navigation, downloads both signed artifacts from their public channels, checks their exact bytes against the trusted manifests, extracts the Portable ZIP, serves Studio and catalog only from that recovered ZIP, runs the local sample and downloads TriNab through the restored catalog. It records public artifact digests, observed remote origins and an icon check, with no installation or account mutation. The optional JSON receipt must be a new path. This is a recipient-side integration test, not a system-wide firewall or external adoption report.

## Recuperar sin GitHub (resumen)

Guarda **Boknex-Start.html** de una fuente de confianza. Comprueba su SHA-256 indicado arriba. Ábrelo en Chrome y pulsa Android o Portable. El ZIP incluye el lanzador, el APK firmado y Studio; descomprímelo y abre `Start Boknex.cmd` si tienes Node.js 24. No necesitas cuenta para descargar. Sí necesitas Internet, el indexador sia.storage y suficientes hosts disponibles. Si el manifiesto caduca, usa una versión renovada de origen confiable; nunca desactives la verificación.
