# Verify two releases with Boknex

## In your browser

[Browser guide and local checklist](https://guillermopg89.github.io/boknex/portal/pilot.html).

Start with **Run local demo** in the browser guide: two synthetic signed files, exact reconstruction, payload savings and rejected corruption. No account or Sia connection; this is not adoption evidence. Use [Compare releases](https://guillermopg89.github.io/boknex/portal/estimate.html) to measure the dense patch for your own files (up to 32 MiB each), locally. This is potential transfer savings, not Sia quota savings, a signed update or real usage. Then use your own files for the real pilot.

1. [Try Studio](https://guillermopg89.github.io/boknex/portal/publish.html?try). Choose your own non-sensitive test build, then **Continue with this file**. The check runs locally. The built-in example stays in the demo.
2. Select **By link** (24 hours), then **Continue**. Check your Sia quota and any charges before publishing. Two files up to 40 MiB each require approximately 80 MiB of pinned storage by link. Stop if charges appear. Save your original access file and password separately and privately.
3. Choose **Copy download link**; share privately with a tester who confirms your signing fingerprint independently. In the same browser, select your recent app or **All projects** and publish a changed build with a newer version and release number, using the original access file. Ask the tester to verify both downloads before the links expire. Expiry does not automatically delete files.
4. **Share pilot results** lets you review an optional summary. Opening the draft sends the version count and combined bytes to GitHub. Posting is public. Describe what worked and what got in the way. Leave out private links, files and credentials.

[Try a sample download](https://guillermopg89.github.io/boknex/catalogo/demo.html) without publishing. Samples and automated checks are excluded from adoption evidence.

## Optional command-line verification

A publisher wants to know whether a recipient can read two consecutive builds through Sia without installing either. This command checks the signatures, insists on a higher sequence and different payloads, and validates both SHA-256 digests. It stages the files in a temporary directory, then removes the directory. It does not update your installed software.

## Try it offline

Use Node.js 24 in a local checkout. The demo generates a temporary signing identity and two small samples. It requires no Sia account, credentials or dependencies.

```sh
node src/pilot.mjs demo
node --test
```

Look for `offline-demo`, two verified payloads and an advancing sequence. This demonstrates verification only. It does not show real Sia usage.

## Check your Sia releases

Use this path only with permission from the publisher. A share can incur storage or download charges for its owner. Review the provider's terms and the optional SDK before use. From the repository directory, install the optional native Sia Storage SDK separately. Use the supported system for your platform and review its dependencies.

```sh
npm install --no-save --package-lock=false @siafoundation/sia-storage@0.2.0
```

1. Get two unexpired Boknex signed release manifests for one project, from the same publisher, with different version labels and contents. Keep the manifests private. Each can grant access to an entire file.
2. Independently confirm the Ed25519 public key in SPKI PEM format, project ID and lowest acceptable release sequence. Only a public key belongs in this command.
3. Choose an existing private workspace with hard-link support and room for both files plus 16 MiB. The example uses project `sample`, minimum sequence 2 and a combined limit of 100 MiB. Replace these values with the trusted ones.

```sh
node src/pilot.mjs --read-sia ../private/publisher.pem sample 2 104857600 ../private ../private/first.json ../private/second.json
```

The limit covers payload bytes. Retries and transport overhead can increase network usage. The sequence is checked within this run. Keep your highest trusted sequence separately for future use. If interrupted by process termination, inspect your private workspace for a leftover temporary folder.

## Share a result voluntarily

The command sends no report. A successful result prints the mode, combined byte count and verification outcomes. It omits filenames, paths, project IDs, keys and share locations. Even byte counts may be sensitive. Review the result before sharing.

[Report your experience or ask for help](https://github.com/guillermopg89/boknex/issues/new?template=pilot.yml). Include a public project URL, what you used it for, whether this was an offline demo or a real Sia read, and any problems you encountered. Avoid raw logs and private data. A self-report alone does not establish independent adoption. Participation is separate from permission to publish software or quote a testimonial.

## Español

Con Node.js 24, ejecuta `node src/pilot.mjs demo` para probar la verificación sin conexión. Para la prueba real necesitas autorización del titular de la cuenta, dos manifiestos de Sia firmados, una clave pública confirmada por otra vía y una carpeta privada. La transferencia puede consumir cuota del titular. El programa comprueba ambas versiones y elimina las copias temporales. No instala aplicaciones ni envía informes. Nunca publiques los manifiestos o las claves.
