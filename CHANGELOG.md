# Release notes

## 2027-01-02 — Android 1.0.26 / Portable 1.0.35
- Real TriNab screenshots, expandable gallery and compact native catalog controls.
- Local binary estimate and publisher preview; verified native differential test harness.


## Android 1.0.25, Portable 1.0.34 and web (2027-01-02)

- Verified native differential downloads with full-file fallback when no eligible base exists.
- Local APK metadata and icon extraction in Studio, with editable fields.
- More informative catalog search, version history and app cards.
- Portable recovery guide and independent Sia recovery check.

## Android 1.0.24, Portable 1.0.33 and web · 2027-01-02

Download progress stays visible when navigating. Android checks the actual app version and matching signer before showing an update. Studio can generate a smaller signed differential update for supported files, with exact-base verification and full-file fallback; the bilingual pilot guide explains the two-release workflow.

## Android 1.0.23, Portable 1.0.32 and web · 2027-01-02

Explore lists apps distributed on Sia. Removed store-only shortcuts and withdrawn listings.

## Android 1.0.22, Portable 1.0.31 and web · 2027-01-02

Find TriNab in Explore and download the signed Android beta from Sia until 1 February at 12:00 UTC. Android opens an installed copy directly.

## Android 1.0.21 and Portable 1.0.30 · 2026-12-31

Search by purpose or platform in English and Spanish. Confirm a spelling suggestion to see the matching app. Studio shows both sharing options and their durations before sign-in.

## Android 1.0.20 and Portable 1.0.29 · 2026-12-31

Check for updates in My apps now includes Boknex itself, even with an empty library. Save a verified APK from Sia under Options or share the installed version using Android. Opening the APK to install it remains your choice.

## Android 1.0.19 and Portable 1.0.28 · 2026-12-30

The share icon on Android opens the system chooser for the signed installer. Portable includes docs/Boknex-Start.html, a standalone browser launcher that retrieves and verifies the latest Android and Portable builds from Sia. Keep a trusted copy on another device. No account is needed to download.

## Android 1.0.18 and Portable 1.0.27 · 2026-12-30

Search My apps on Android when four or more entries are available. Installed apps show their version and an Open button. In Portable, paste a Boknex link into the catalog search box to verify it locally or launch Studio with Publish.cmd. The ZIP includes the signed Android 1.0.18 APK. The previous Sia update links remain valid.

## 0.2.0-preview.2 · 2026-12-27

Use this version for the pilot. Windows checkouts now preserve the exact bytes of the published site and signed files, even when Git normally converts line endings. Preview 1 could fail offline catalog verification on Windows. The payloads and verification rules are unchanged.

## 0.2.0-preview.1 · 2026-12-27

Boknex Reader now checks two signed releases of one project in a single run. [Run the pilot](PILOT.md) with generated offline samples or authorized Sia objects.

- Checks the trusted publisher key, project, sequence floor, distinct versions, expiry and combined payload limit before network reads.
- Checks the payload digests and rejects a release that expires during verification.
- Prints a minimal local summary. No automatic reporting or installation.
- Adds a public feedback form that separates offline testing from actual Sia use.

### Maintainer verification

A controlled test on 27 December 2026 read two temporary Sia shares through the same command shipped in this preview. The payloads were the existing web Reader releases 1.0.1 and 1.0.2, totaling 13,909 bytes. Both signatures and digests verified. The maintainer then revoked both shares, removed the two test objects and confirmed the storage quota returned to its prior level.

This is internal functional evidence. It does not measure independent adoption, public Sia traffic, network overhead or operating costs. The two test capabilities have expired or been revoked. To repeat the test, use your own authorized materials.

### Limits

This is a source preview for Node.js 24. Direct Sia reads require the optional SDK and permission from the account owner. The catalog continues to deliver its public files through HTTPS. Android builds remain private. Report sensitive problems through [the security channel](SECURITY.md).
