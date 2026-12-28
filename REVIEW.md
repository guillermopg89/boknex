# Public release review

A listing can be requested directly in [Studio](https://guillermopg89.github.io/boknex/portal/#apply). A signed release is optional. The following steps ask for review of a specific file for public HTTPS distribution. They do not publish or upload the file.

## Publisher

Use Node.js 24 and a local checkout of this repository. Run the commands from the repository root. Replace the sample paths with paths to a private working directory **outside** the checkout. Restrict its permissions to your account.

1. In Studio, export the public listing from **Request a public listing → Add a signed release**. Prepare a new release with the exact file and export its draft. Use a higher release number for each update. Studio drafts expire after 24 hours. Review promptly or sign a fresh draft.
2. Review the listing, file name, release notes, project and version. These become public. Remove secrets and personal information. Sign only files you are authorized to distribute.
3. Use your existing Ed25519 publisher key in PEM format. Only for a new identity, generate a key once and back it up securely.

```sh
node src/public-review.mjs keygen ../private/publisher.pem
```

4. Sign locally. The command checks the file against the draft and signs the release and its listing together. Output files must be new.

```sh
node src/public-review.mjs sign ../private/listing.json ../private/demo-1.json ../private/demo.zip ../private/publisher.pem ../private/review.json
```

5. Open **only review.json** in the Studio signed release panel. Check the preview and copy the verified public JSON into the GitHub request description below the listing. Include the displayed request digest. Confirm the details before submitting. Never attach the private key, a private package, a download capability or an APK. Provide a public source for the exact artifact through an established project channel.
6. Confirm your publisher key independently through an established project channel. The request itself cannot establish ownership. Retain the same key and project ID for updates.

## Reviewer

Compare the public listing with the established project. Obtain the publisher's SHA-256 fingerprint of the Ed25519 SPKI DER public key independently of this request. Match the request digest and check the exact file without executing it. For a first release, confirm the absence of earlier or withdrawn records before using `--first`. For updates, replace `--first` with the path to the last approved candidate object from the maintained review history.

```sh
node src/public-review.mjs review ../private/review.json ../private/demo.zip PIN_HEX REQUEST_DIGEST_HEX --first ../private/pending.json
```

A successful result remains pending manual review. Check rights, ownership, safety, expiry and the public catalog history before approval. Preserve the candidate object only after approval. Recheck the file immediately before distribution. The command cannot update the live catalog or sign as the operator.

## Español

En Studio puedes solicitar una ficha sin firmar. Para añadir una versión, exporta la ficha y el borrador de la versión. Revisa los datos públicos y firma en tu ordenador con el comando anterior. Guarda la clave fuera del repositorio y no la subas. Abre únicamente review.json en Studio, revisa los datos y copia el JSON verificado en la descripción de la solicitud de GitHub. Confirma la identidad por un canal independiente. La aprobación es manual. Conserva la misma clave y aumenta el número de publicación en cada actualización.

## Two-release pilot

[Volunteer or share public results](https://github.com/guillermopg89/boknex/issues/new?template=pilot.yml). Use an app you maintain. Test two distinct archives of the same project with the same publisher key. Increment the version and release number. Check both signed previews in Studio and report any obstacles. A listing is optional and requires separate consent. No secrets or private artifacts belong in a public issue.

## Operator handoff

The catalog-approval module stages decisions offline. Initialize once from trusted signed feeds. Retain the operator key, publisher consent, ledger and independently pinned current head in private storage. Recheck ownership, rights and safety separately. Serialize changes and reject a stale head before deploying. Only deploy the contents of the public staging folder after the complete stage succeeds and its head is recorded. Preserve the prior ledger and advance the trusted head after confirming deployment.

Approval supports ZIP and tar.gz archives. Adoption binds an identical existing release to reviewed metadata once. Withdrawal removes a listing and its delivery entry and reserves the identity against reuse. Remove any hosted file separately if needed. Withdrawal does not delete copies already downloaded.

## Sia

This pilot accepts a public review request for an existing developer-hosted Sia release. Studio verifies the signed request in your browser. Catalog approval, storage-account ownership, costs and distribution rights still need separate review. No automatic publication takes place.

1. In [Studio](https://guillermopg89.github.io/boknex/portal/#apply), enter the public listing and choose **Add a signed release → Export listing**. Check the listing for confidential information. The URL must identify the exact GitHub repository or Google Play app you maintain.
2. Use a signed Sia release manifest from your own account, with an APK, ZIP or tar.gz up to 8 MiB. Keep the manifest, publisher key and output files in a private folder outside the checkout. The key must match the one used for this release. Use Node.js 24.
3. Only proceed if you authorize public downloads and accept the storage and possible traffic costs on your account. Anyone with the eventual public share can download the file. The following command signs that authorization locally. It does not upload data.

```sh
node src/sia-review.mjs --authorize-public-sia ../private/listing.json ../private/release-manifest.json ../private/publisher.pem ../private/boknex-submission.json ../private/sia-review.json
```

4. **Only sia-review.json is for the public form.** Open it in Studio and check the preview. It includes the listing, signing public key, version, sequence, size, expiry and hashes. The share credential and download location stay in the private package. If you submit the request, use only the verified public JSON in the GitHub description.
5. Keep boknex-submission.json private. It grants access to the release. Share it only through a separately agreed private review channel. Never post it in issues or attach it to the public request. Do not send signing keys or account credentials.

A reviewer with both files can verify the match locally. Compare the returned receipt with the public request and the publisher fingerprint with an independent trusted source. Check the artifact, ownership, prior releases and permissions before any approval.

```sh
node src/sia-review.mjs check ../private/sia-review.json ../private/boknex-submission.json
```

### En español

Exporta la ficha en Studio y utiliza el manifiesto firmado de tu propia cuenta de Sia. Ejecuta el primer comando solo si autorizas las descargas públicas y aceptas los posibles costes en tu cuenta. **Abre únicamente sia-review.json en el formulario público.** El archivo boknex-submission.json permite descargar la versión y debe permanecer privado. El segundo comando comprueba que ambos archivos corresponden a la misma solicitud. La aprobación es manual.

### From a private release to a public listing

After a verified upload, expand **Request a catalog listing**. Enter the public project page and review the draft. Submitting on GitHub is a separate public action. A listing alone links to your project.

For a ZIP or TAR.GZ up to 95 MiB, you can separately authorize a public HTTPS copy for 90 days. Make the identical archive available on the project's public release page. Studio signs a new public manifest and includes the proof in the draft. Never post the private package, access file or Sia link.

The reviewer must verify the publisher fingerprint independently, check the request digest and obtain the exact named archive from the public project. Use the existing approval workflow. A submitted issue alone cannot change either signed feed. Expiration of a private share does not remove a public copy.

### Offline review and Sia delivery

Studio can export a request locally without opening a GitHub issue. Deliver it separately through an agreed channel. For a signed request use `node src/catalog.mjs review public-review.json` to verify its signature and print the fingerprint and receipt. Plain listings require manual review.

Only add a Sia source after obtaining explicit authorization for a dedicated public read capability. An existing operator-signed route must match an already approved catalog release. Never provide a private share or publisher access file. To stage a replacement, run:

    node src/catalog-sources.mjs add signed-public-route.json candidate.json
    node src/catalog-sources.mjs remove owner/project candidate-withdrawal.json

Each command reads the current index and creates an independent candidate. Review the diff before replacing docs/catalogo/sources.json. Removal from the index does not revoke a Sia sharing key. Revoke the dedicated share separately. Run node --test before deployment and node src/verify-live.mjs afterward.

### Preauthorize the next archive

Use this option only for an existing reviewed publisher. In a private operator policy, set the action to `stage-next-archive`. Supply the current ledger head, id, project, independently verified publisher pin, exact next sequence, version, archive name, SHA-256 and authorization deadline (fields `head`, `id`, `project`, `pin`, `sequence`, `version`, `name`, `sha256`, `until`). Obtain the expected archive digest independently. Omit the receipt. Keep policy, state and operator key outside the submission directory.

    node src/approve-release.mjs STATE POLICY OPERATOR_PEM SIGNED_PROOF ARCHIVE NEW_STAGE

The command verifies the proof, derives its receipt and checks the archive against the approved digest. Only ZIP and TAR.GZ updates with unchanged listing text qualify. A new publisher, key change, skipped sequence or changed listing needs separate review. Check release notes, platform and expiry in the private stage before deployment. This command neither deploys nor grants Sia access. Use the existing exact receipt policy when all signed metadata must be preapproved.
