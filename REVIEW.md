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
