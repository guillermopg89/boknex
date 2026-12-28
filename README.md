# Boknex

[Download Boknex for Android](https://guillermopg89.github.io/boknex/android/) · 1.0.6 · Signed direct APK. Android 9+ with current WebView. Download signed catalog files from Sia inside the app. [View public Sia storage](https://guillermopg89.github.io/boknex/catalogo/network.html). This release installs separately from internal builds.

[Android source and build instructions](android/README.md)

Check a signed software release before using it. Boknex verifies the publisher signature, the minimum acceptable release sequence, the expiry date and the downloaded bytes. Publishers can share files through Sia Storage. Recipients do not need the publisher's account credentials.

[Try the browser demo](https://guillermopg89.github.io/boknex/) · [Explore the catalog](https://guillermopg89.github.io/boknex/catalogo/) · [Developer portal](https://guillermopg89.github.io/boknex/portal/)

## New in 0.2.0-preview.2

[Check two releases](PILOT.md) in one command. With Node.js 24, try the offline example from this checkout.

    node src/pilot.mjs demo

For real Sia transfers, follow the [private setup instructions](PILOT.md#check-your-sia-releases). [Tell us what worked](https://github.com/guillermopg89/boknex/issues/new?template=pilot.yml) without sharing private files. [Read the release notes](CHANGELOG.md).

## Scope

This independent Apache-2.0 preview includes the command-line reader, the browser demo, catalog and public review tools. Studio prepares local drafts and verifies signed submissions. The [Sia publishing preview](https://guillermopg89.github.io/boknex/portal/publish.html) signs in the browser after checking the uploaded bytes. It loads the pinned Sia SDK 0.2.0 from jsDelivr with integrity checks. Keep your encrypted .boknex file and password separate and private. Use the same identity and increase the release number for updates. Check your account terms before approving transfers. Sharing expires after 24 hours. Stored files may still use quota after expiry or an interrupted transfer. Keep the tab open until you save the signed package. Network uploads do not resume after closing the tab. The public catalog offers verified HTTPS downloads and a [direct Sia copy of Reader](https://guillermopg89.github.io/boknex/catalogo/reader-sia.html). See the [delivery test and reproduction steps](SIA-DELIVERY.md). The optional CLI transport reads directly from Sia. The private Android candidate and signing credentials are excluded.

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

The “Built on Sia” badge is the unchanged light primary PNG from the [Sia Foundation brand guidelines](https://docs.sia.tech/miscellaneous/sia-brand-guidelines). Its use indicates integration only. The badge is excluded from the software license.

## Desktop catalog and updates

Use Node.js 24 and a private destination directory. The minimum sequence must come from a trusted source. Check the latest catalog before each download.

    node src/catalog.mjs list
    node src/catalog.mjs get guillermopg89/boknex 3 ./downloads https
    node src/catalog.mjs get guillermopg89/boknex 3 ./sia-downloads sia

For Sia, follow the SDK setup in PILOT.md first. The command checks the signed catalogs and the operator-approved download route, verifies the final digest and refuses to replace an existing file. Run the same command after interruption to reuse completed Sia blocks. Delete the destination's .boknex-cache to free space. Use the same directory for updates and move old files out of the way if the filename is unchanged. The command never launches a downloaded file.

In Studio, choose **My projects on this device** to start a new release. The browser remembers project IDs, versions, sequence numbers, expiry and public keys. Keep the encrypted publisher file separately. Clearing history neither revokes a share nor resets the catalog's approval rules.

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

In [Studio](https://guillermopg89.github.io/boknex/portal/publish.html), choose **Public GitHub channel** at the final review only for a public release. The default private-by-link option lasts 24 hours. A public channel uses a dedicated 30-day share. Keep your original .boknex access file and password private.

1. Enter your public GitHub repository as owner/repo. Use the main branch.
2. After verification, save the channel JSON. It grants public read access to that release. Upload it unchanged to the repository root and commit. Never upload an access file or a private package.
3. Select **Verify and copy link**. Share that link from your official project page. Recipients can check the signing fingerprint there. The link pins a key, not the real-world identity of its holder.
4. Before expiration, publish with the same project ID and signing key, increase the release number and replace the same JSON. GitHub may cache the old file for several minutes. Older copies can remain in Git history. Revoke a share separately in Sia when needed.

For automation, run these from this checkout with Node 24 and GitHub CLI authenticated to your own public repository. Each command publishes the selected read capability immediately. Use only a channel file intended for public access. No catalog approval or GitHub token in Studio is required.

    node src/publish-channel.mjs --create-public owner/repo boknex-my-app.json
    node src/publish-channel.mjs --update-public owner/repo boknex-my-app.json

The publisher supplies a new signed file for each release. An update checks the existing key, project, sequence and GitHub file revision. Previously seen versions are remembered per browser. New browsers cannot detect an older still-valid release on their first visit. Catalog inclusion is a separate reviewed process.

## Adoption evidence

The [dashboard](https://guillermopg89.github.io/boknex/catalogo/network.html) separates signed catalog storage from voluntary usage reports. In the web reader open Sia activity, review your counters and optionally open a public GitHub draft. This shares platform and totals with GitHub. Posting associates them with your public GitHub account. Do not report tests or duplicate activity. Browser counts track verified payloads before operating-system save confirmation. Cached bytes are counted separately.

Maintainers review external reports before applying the usage-reviewed label. Exclude staff, automated tests and suspected duplicates. Remove the label if a report changes or is withdrawn. The dashboard reads public issues and counts only the newest reviewed snapshot per account and platform. These are self-reported totals, not authenticated usage, unique installs or a complete network download count. No automatic download telemetry is sent.
