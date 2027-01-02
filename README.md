# Boknex

[Publish from Studio or the CLI · updates and CI](PUBLISH.md)

[Download Boknex for Android](https://guillermopg89.github.io/boknex/android/) · 1.0.25 · Signed APK via Sia. The browser checks the release signature and SHA-256 before saving. Android 9+ with current WebView. Download signed catalog files from Sia inside the app. [View public Sia storage](https://guillermopg89.github.io/boknex/catalogo/network.html). This release installs separately from internal builds.

[Android source and build instructions](android/README.md)

Check a signed software release before using it. Boknex verifies the publisher signature, the minimum acceptable release sequence, the expiry date and the downloaded bytes. Publishers can share files through Sia Storage. Recipients do not need the publisher's account credentials.

[Verify a live Sia download](https://guillermopg89.github.io/boknex/catalogo/demo.html) · [Try the browser demo](https://guillermopg89.github.io/boknex/) · [Explore the catalog](https://guillermopg89.github.io/boknex/catalogo/) · [Developer portal](https://guillermopg89.github.io/boknex/portal/)

[Try publishing in your browser](https://guillermopg89.github.io/boknex/portal/publish.html?try) · [Test two versions with a recipient](PILOT.md#in-your-browser)

## Command-line preview 0.2.0-preview.2

[Check two releases](PILOT.md) in one command. With Node.js 24, try the offline example from this checkout.

    node src/pilot.mjs demo

For real Sia transfers, follow the [private setup instructions](PILOT.md#check-your-sia-releases). [Tell us what worked](https://github.com/guillermopg89/boknex/issues/new?template=pilot.yml) without sharing private files. [Read the release notes](CHANGELOG.md).

## Scope

This independent Apache-2.0 project includes the command-line reader, browser Studio, catalog, Android app and Portable distribution. Studio checks uploaded bytes before signing a release and uses the bundled integrity-checked Sia SDK 0.2.0. Keep your encrypted .boknex file and password separate and private. Use the same identity and increase the release number for updates. Check your account terms before approving transfers. Link sharing expires after 24 hours; public catalog releases last 30 days. Stored files may still use quota after expiry or interruption. Keep the tab open until you save the signed package; larger uploads may reuse sealed checkpoints as described below. Explore shows apps available through Sia, and the [Reader sample](https://guillermopg89.github.io/boknex/catalogo/demo.html) is separate. See the [delivery test and reproduction steps](SIA-DELIVERY.md). The optional CLI transport reads directly from Sia. Private builds and signing credentials are excluded.

The QR encoder under docs/portal is MIT licensed. See docs/portal/NOTICE.txt.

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

The “Built on Sia” badge is the unchanged light primary PNG from the [Sia Foundation brand guidelines](https://docs.sia.tech/miscellaneous/sia-brand-guidelines). Its use indicates integration only. Boknex is an independent project, not an official Sia Foundation application or an endorsed project. The badge is excluded from the software license.

## Desktop catalog and updates

Use Node.js 24 and a private destination directory. The minimum sequence must come from a trusted source. Check the latest catalog before each download.

    node src/catalog.mjs list
    node src/catalog.mjs get guillermopg89/boknex 3 ./downloads https
    node src/catalog.mjs get guillermopg89/boknex 3 ./sia-downloads sia

For Sia, follow the SDK setup in PILOT.md first. The command checks the signed catalogs and the operator-approved download route, verifies the final digest and refuses to replace an existing file. Run the same command after interruption to reuse completed Sia blocks. Delete the destination's .boknex-cache to free space. Use the same directory for updates and move old files out of the way if the filename is unchanged. The command never launches a downloaded file.

In Studio, choose **Update an app** to start a new release. The browser remembers project IDs, versions, sequence numbers, expiry, public keys, file sizes and SHA-256 digests. Keep the encrypted publisher file separately. Clearing history neither revokes a share nor resets the catalog's approval rules.

Public Sia downloads in the web catalog reuse matching 1 MiB blocks in this browser. Reopen the release and click download to continue. Cache eviction, private browsing and clearing blocks can require another transfer. HTTPS remains a separate choice. This feature does not resume a publisher upload after closing the tab.

### Preparing an approved archive

Keep the operator policy, signing key, previous stage and output outside the site. Independently confirm the publisher fingerprint and inspect the archive. Create a private JSON policy with action "approve", id, project, numeric sequence, pin (fingerprint), receipt, head (trusted previous ledger digest) and until (UTC expiry). Never use a policy supplied by a publisher.

    node src/approve-release.mjs PREVIOUS POLICY KEY PROOF ARCHIVE NEW

The command checks authorization, signatures, version and bytes and signs a new catalog. Use a single operator and check the current head before deploying. Only deploy NEW/public after success. Preserve previously published files and reconcile Sia routes for changed releases. Keep the new ledger and head private. Discard incomplete output.

Browser uploads larger than 40 MiB save SDK-sealed progress in IndexedDB. Reopen the same project and select the identical file with the same identity and account. A completed part can be reused if still available on Sia. Check quota before retrying. This covers interrupted uploads up to pinning. Closing private browsing can erase progress.

### Operator transition

The existing catalog signatures remain valid for installed clients. The deployment audit also checks an independent Ed25519 signature on each of the same listing, delivery and Sia route payloads. The second key is pinned in src/secondary.mjs. Current web and CLI clients use the second key and the v2 feeds. Legacy clients keep the original paths. The audit checks both. Do not remove the original signatures while installed clients depend on them.

When updating a feed, prepare all signed data and verified files first. Generate catalogo/secondary.json using makeProof(listings, downloads, sources, key) in an operator-controlled environment. Never place signing keys in the site or repository. Run `node src/prepare-current.mjs` to derive the v2 feeds. Stage both feed sets together with the proof, run the tests, then run node src/verify-live.mjs after deployment.

### Private downloads

After verification, select **Copy download link**. Share it privately. Anyone who receives it has read access until expiry or revocation. The recipient checks the sender and chooses **Download via Sia**. The browser verifies the signed content. A signature made with a key included in the link does not establish the sender's identity.

Links from earlier versions also open the download screen. The fragment is cleared when opened. To retry after a reload, open the original link again. Files over 128 MiB require a browser with a disk save picker. The download is committed after the final SHA-256 check. The maximum accepted size is 20 GiB. Never share an access file or publish a private link in an issue.

## Publish independently

In Studio choose **Publish in my Sia catalog**. A public release lasts 30 days. Each signed listing uses an extra 40 MiB of pinned quota and remains until removed. Keep your signing key and Sia account. Use the same project ID and increase the sequence to update an existing link. A project link also grants read access to that publisher's public catalog. Use the default 24-hour transfer for a one-off file. Treat any link as a read capability.

[Recovery checklist, trusted checksums and end-to-end rehearsal](RECOVERY.md).

**Start without GitHub Pages.** From a trusted copy of Boknex for Android, tap the share icon and choose a nearby device. Android shares the installed APK only. To save a fresh copy from Sia, use My apps → Options → Save Boknex installer. To update Boknex, select My apps → Check for updates and open the verified APK in Files. The recipient decides whether to install it. Alternatively, copy [Boknex-Start.html](https://guillermopg89.github.io/boknex/Boknex-Start.html) (SHA-256 660d25da9211efe515322f42f3cf8c9955b65007a2d6830bc493679c3087e4de) from the Portable docs folder to another computer, open it in Chrome and choose Android or Portable. The launcher includes the Sia SDK. It needs internet access to Sia and verifies the publisher signature and file digest before saving. Only use a launcher received from a trusted source.

Download [Boknex Portable 1.0.34 via Sia](https://guillermopg89.github.io/boknex/portal/receive.html?portable) (SHA-256 32e1b606bfb627607df75cb75e39f0f8b301e8924da372f20419a231b96cf17d). The ZIP includes Studio, catalog, licenses and the signed 1.0.25 APK. On Windows with Node 24, extract the archive and open `Start Boknex.cmd`. Extract it and run this command from the extracted directory or a checkout with Node 24:

```sh
node src/local-studio.mjs
```

Open http://127.0.0.1:4176/boknex/portal/publish.html and paste a #sia= code or link. Local Studio serves the pinned SDK from disk. The shared catalog is at /boknex/catalogo/. Legacy GitHub channels still open in the hosted reader.

The curated catalog polls the Sia share for signed snapshots. The initial v5 object is pinned by digest. For each later revision, serialize the three public v2 documents in listings, downloads, sources order using JSON.stringify. Sign signingBytes({revision,bytes,sha256}) from docs/catalogo/sia-index.mjs with the current catalog key (Ed25519). Store those three fields and the base64 signature in UTF-8 JSON object metadata. Pin, share under the same catalog key and read back with a fresh client. Retain the initial object for older clients. Rotate the bootstrap share before 2027-06-26 and renew releases before their respective deadlines. Cached copies remain subject to digest, signature and expiry checks.

Decentralization limits: the indexer is sia.storage. Curated listings require operator review. GitHub hosts the public web interface, source, optional HTTPS copies including the APK and some legacy tools. Hosted pages and Android include the integrity-checked SDK. Store-only links are not listed in Explore. The local Sia path works without GitHub or jsDelivr after setup.

## Adoption evidence

The [dashboard](https://guillermopg89.github.io/boknex/catalogo/network.html) separates signed catalog storage from voluntary usage reports. In the web reader open Sia activity, review your counters and optionally open a public GitHub draft. This shares platform and totals with GitHub. Posting associates them with your public GitHub account. Do not report tests or duplicate activity. Browser counts track verified payloads before operating-system save confirmation. Cached bytes are counted separately.

Maintainers review external reports before applying the usage-reviewed label. Exclude staff, automated tests and suspected duplicates. Remove the label if a report changes or is withdrawn. The dashboard reads public issues and counts only the newest reviewed snapshot per account and platform. These are self-reported totals, not authenticated usage, unique installs or a complete network download count. No automatic download telemetry is sent.

## Independent catalogs and offline use

In Android 1.0.25, open My apps. In the web catalog, select My apps. Select **My catalogs** and paste a public publisher catalog link. Following stores its read capability in this browser. Open the saved entry to fetch signed releases directly. Only follow publishers you trust. Remove an entry to forget its link.

Choose **Save offline** while connected. Wait for the verified count before disconnecting. This stores the catalog interface and eligible files from the signed curated feed in this browser. Separate beta downloads, new versions and publisher feeds require connectivity. Expiry checks apply offline. Clearing browser data or storage eviction can remove saved copies. The 1.0.34 portable archive includes offline saving.

## Reproduce the portable release

With Node 24, Git and JDK 17 installed, run `node src/build-portable.mjs` from the repository root. For a byte-identical rebuild of Portable 1.0.34, use [the release commit](https://github.com/guillermopg89/boknex/tree/portable-1.0.34) rather than subsequent web or documentation changes. In the extracted folder, open `Publish.cmd` to go straight to Studio or `Start Boknex.cmd` for the catalog. Paste a Boknex download or update link in the local catalog search field and choose Open. The browser checks the signed package locally without visiting the original host. Fresh Sia downloads still need a working indexer. The builder reads the signed Android manifest, checks the APK digest and excludes historical APKs. Run `node --test` for the JavaScript suite.

To exercise the native save code without a phone, compile and run:

```sh
javac --release 8 -d android/out android/VerifiedExport.java test/VerifiedExportTest.java
java -cp android/out app.boknex.android.VerifiedExportTest
```

Append a file path and its SHA-256 digest to the Java command for a real disk round trip. The Android file picker still needs a device test.

### Check the local catalog without GitHub

From a checkout with Node 24 and Chrome, run `node src/check-independent.mjs`. Set `CHROME_PATH` if Chrome is outside its standard Windows location. This uses a fresh temporary profile, blocks GitHub and jsDelivr, opens Studio and verifies the curated Reader sample via Sia. Run `node src/check-trinab.mjs` separately to verify the current TriNab beta and catalog download route without installing it. Downloads stay in memory. These checks require internet and sia.storage and do not demonstrate external adoption.

### First release in Studio

[Try Studio without an account](https://guillermopg89.github.io/boknex/portal/publish.html?try). Choose **Run sample** or check a file locally. Studio uses a temporary signing key, verifies the signature and checks that altered release details fail. This does not verify the author of an APK or publish anything. Run `node src/check-studio-trial.mjs` to reproduce the browser check.

Choose your app file, check the suggested project and version, and choose a 24-hour link or your own 30-day catalog. New publishers download an encrypted .boknex file once. Keep the password separately and confirm the file is saved. To publish an update, choose **Use an existing access file**. Approve access on sia.storage and review quota and visibility before uploading.

In Portable, send the download code privately. The recipient can paste it into **Open a download or catalog code** in Studio. Anyone with the code can download the file until expiry. Never share your .boknex file.

Run `node src/check-first-publish.mjs` with Chrome and Node 24 to check the mobile layout through creation of a Sia approval request. The test stops before granting access and does not upload data.
