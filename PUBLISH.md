# Ship a signed update

In [Studio](https://guillermopg89.github.io/boknex/portal/publish.html), choose the file, select **My public catalog**, and confirm the storage estimate. Under Advanced, choose Beta for a separate feed or add release notes. Beta is public too. For a test outside the catalog use the default 24-hour link. Anyone with that link can read the file.

In **My apps**, choose Update and select the new file. Keep the same signing vault, Sia account, project and channel. Choose public catalog again to refresh the shared link. Each publication uses storage and gives the new file 30 days. Older objects may still use space. An expired file cannot be downloaded until a newer valid release is published. There is no automatic renewal.

## Terminal

From this checkout with Node 24, preview locally without an account.

```sh
node src/boknex.mjs publish app-1.0.0.apk
```

For a real public release install the native adapter with `npm install --no-save --package-lock=false @siafoundation/sia-storage@0.2.0`. Use a trusted machine with an existing Sia application account. Set BOKNEX_APP_ID and BOKNEX_APP_KEY to the account's hex application ID and key, BOKNEX_VAULT to the path of the encrypted Studio .boknex file and BOKNEX_PASSWORD to its password. Keep them outside version control and logs. A vault alone does not configure the native Sia account.

```sh
node src/boknex.mjs publish app.apk --version 1.0.1 --notes "Fix offline mode" --confirm --max-mib 80
```

Use `--project app` to keep an ID when filenames change, or `--track beta` for app--beta. The CLI reads the latest signed sequence before uploading. Run only one job per channel at once. The MiB cap limits estimated logical storage per run, not billing. No plan is purchased. Check account usage after a failed upload before retrying.

Share the returned #sia= code in Portable or append it to the URL of your trusted portal/receive.html. The code grants public catalog read access. The channel works without GitHub.

### Optional CI

On a trusted runner with the checkout, adapter, APK and secrets already provisioned, the same command works as a manual GitHub Actions step. Restrict it to protected releases. Never expose publishing credentials to pull requests.

```yaml
- name: Publish signed release
  if: github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'
  run: node src/boknex.mjs publish app.apk --project app --version "$VERSION" --confirm --max-mib 80
  env:
    VERSION: ${{ inputs.version }}
    BOKNEX_APP_ID: ${{ secrets.BOKNEX_APP_ID }}
    BOKNEX_APP_KEY: ${{ secrets.BOKNEX_APP_KEY }}
    BOKNEX_VAULT: ${{ secrets.BOKNEX_VAULT_PATH }}
    BOKNEX_PASSWORD: ${{ secrets.BOKNEX_PASSWORD }}
```

## Web integration

Serve docs/portal and docs/catalogo together. Pin the channel from a trusted source in your app. Supply the currently installed release number, not the version string.

```js
import {checkUpdate} from './portal/updates.mjs';
const update = await checkUpdate(channel.slice(5), installedSequence);
if (update.available) {
  button.textContent = 'Download ' + update.version;
  button.onclick = async () => {
    const {blob, reused} = await update.download();
    // Hand the verified Blob to your save UI. reused counts local bytes.
  };
}
```

For files over 128 MiB pass a File System Access handle to download({handle}). This streams to disk and returns a null blob. No installation runs automatically. On supported browsers, public releases over 1 MiB and up to 128 MiB can reuse verified 1 MiB blocks. If a signed map or cache is unavailable the client verifies a full download. My apps counts successful verification on this browser only, including repeat downloads. After verification on a public channel, recipients can copy a voluntary report and send it themselves. Paste it under My apps → Download stats. These separate, unverified counts cover the current or previous version at import. The code includes a public signing fingerprint, release coordinates, size, bytes reused and a random receipt ID. Duplicate receipts are ignored. Counts do not identify people. Clearing history removes imported reports. There is no visitor tracking or global download total.

For public releases, open App preview at review time to add a short description and up to two screenshots. Studio re-encodes them as small JPEG previews, signs them for this version and stores them alongside the artifact on Sia. Previews and block maps over 13 MiB of file size (up to 128 MiB) use one additional 40 MiB slab per release, shared by both when present. Previews are public. Check that they contain no private information.

### Compact binary updates
The Studio review can offer smaller updates when the same publisher has a previously verified public release saved locally, the new file is at most 32 MiB, and the account has room for the full release, catalog, attachment and patch. Studio compares the two verified local files before publishing and displays the actual candidate patch size and potential payload saving alongside additional pinned storage. Extra storage is slab-rounded; a smaller download does not imply lower storage fees. The publisher can disable the option before confirming. If the comparison is unavailable or the patch is not smaller, only the full release is offered. Capacity and the patch are checked again before publication. The patch is signed and privately shared as a dependency of the full signed release, not listed as a standalone app. The full artifact remains available to older clients.

A compatible browser keeps up to four recently verified small files in its local Cache Storage (at most 32 MiB each). The cache stores artifact bytes, sequence and SHA-256, never signing keys or share capabilities. Studio retains the public signed package for a verified catalog release to prepare the next update. Clear Studio history or the site's browser data to discard this local state. With a matching local base, the reader checks the signed offer, patch and full target, then downloads and reconstructs the smaller patch; without one it uses the usual full transfer. An invalid signed offer or corrupt patch must not silently become a full transfer. The browser never installs software automatically.

Available in the published web/Portable Studio. Internal validation on signed TriNab APKs saved 50.06% of payload bytes; full and patch each still occupy a 40 MiB slab. The browser flow was verified using a local transport fixture; the same publisher and recipient modules were also tested over the real Sia network using a native SDK adapter, with exact reconstruction and full-file fallback. Android 1.0.25 also supports verified native differential reconstruction using an eligible exact installed base for pinned apps or a previously verified local export. If no eligible base exists, it receives the full artifact. The native algorithm was tested against the same signed APK pair; physical handset testing covered installation, catalog, download and update checks, not a live compact patch transfer. These are internal technical tests, not independent adoption or storage/fee savings.
