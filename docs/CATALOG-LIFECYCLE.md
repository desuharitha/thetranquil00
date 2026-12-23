# Catalog lifecycle requirements

## Release status

The application remains in testing. The existing 167 recordings and current test uploads are not the final master versions. The owner deletion workflow below is implemented locally and requires the updated Firestore rules before frontend publication. Bulk test-generation retirement and a private physical R2 archive remain future work.

## Current implementation and deployment

Upload a song includes Manage existing songs with Active songs, Pending approval, Obsolete and History. A request leaves the song active. Approval by a different owner archives it atomically with its audit record; cancellation and rejection leave it active. Any current owner can restore an approved archive. No audio or catalog metadata is deleted or moved. This version uses a logical Obsolete archive, retaining R2 object keys and stable track IDs. Historical direct public R2 links still work; Obsolete is not a private audio-storage boundary.

Owners can use Edit name on active or archived songs. Names are trimmed, required, and limited to 200 characters. Shared catalog titles propagate to browsing, playlists, the current player, queue and media-session metadata without restarting audio. Edits retain track IDs, files, tags and album metadata, and do not require another owner's approval. Historical deletion requests retain their original title snapshot while the management screen displays the latest title. Existing owner-only catalog rules authorize title edits; no additional rules deployment is needed for renaming.

Firestore stores public availability only in songLifecycle/{trackId}, and owner-only audit records in songDeletionRequests/{requestId}. Firestore rules enforce the owner identities and atomic transitions even if callers bypass the UI. Private playlists/favorites keep their IDs, playlist screens show unavailable references, and restored songs reappear automatically. Archive updates remove songs from app lists and queues and stop current playback. This relies on the client receiving availability updates; an offline device or previously copied public URL is not revoked.

Publish the entire repository firestore.rules file in Firebase Console, project tcave-721983, Firestore Database > Rules. Preserve the existing owner, personal library, catalog and play-count rules by publishing the complete file. Then publish the frontend. No Worker or R2 configuration change is required. Do not publish this frontend first: it requires access to the new availability collection and intentionally does not allow playback when availability cannot be checked.

Verification: npm run build; node --test scripts/listen-tracker.test.mjs scripts/library-groups.test.mjs scripts/upload.test.mjs; npx --yes firebase-tools@13.35.1 emulators:exec --only firestore --project demo-tranquil-lifecycle --config firebase.test.json "node --test scripts/song-lifecycle.test.mjs". Emulator tests exercise the actual rules and service transactions with isolated mock accounts, including hostile writes, concurrent approvals, restoration, audit preservation and public/private read boundaries. The test script refuses a non-loopback emulator host.

After deployment, owner A requests deletion of one test song; owner B approves it. Verify phone playback/queue removal, playlist unavailable entries and restoration using both accounts. No current recording has been archived as part of development.

## Retiring test recordings

Track a catalog generation and test/master designation independently of album, language and category. Preserve existing track IDs when retiring content. Owners must be able to select the test generation for retirement without selecting master recordings.

Provide an owner-only Obsolete archive. Retired tracks disappear from normal browsing, search, queues and playback; playlists retain a recoverable unavailable reference. Retain metadata, original storage key, archive location and audit history so restoration is possible.

R2 folders are object-key prefixes. A physical move to obsolete/ requires copy, verification, catalog update and only then removal of the old active copy, with retry and partial-failure recovery. Merely hiding a public URL does not prevent direct access. Implement and verify archive access restrictions before promising private archival. Do not move the current test collection until the retirement workflow is ready and explicitly used by owners.

## Owner deletion requests

Add a Manage existing songs section alongside Upload a song. Owners can find a track and request deletion with a reason. Show pending requests and allow cancellation before approval. A request leaves the song active until approved.

A different authenticated owner must approve the request. The requesting owner cannot approve their own request. Enforce owner identity and separation of duties on the backend, not only through disabled UI controls. Record requester, approver, reason, timestamps, track ID and operation status. Allow rejection without changing the active recording.

Approval archives the recording into Obsolete rather than permanently deleting its audio or metadata. Handle repeated approvals and interrupted storage operations safely. Offer restoration. No automatic purge or permanent-delete operation is authorized by this requirement.

## Acceptance before master ingestion

- Retire the test generation without affecting master recordings.
- Verify unavailable playlist entries and restoration preserve stable references.
- Reject self-approval and non-owner requests server-side.
- Verify approval, rejection, cancellation, duplicate requests and interrupted archive recovery.
- Confirm audio and metadata remain recoverable after approved deletion.
- Verify ordinary users cannot browse or play archived songs through the application, and document actual direct-URL access behavior.
