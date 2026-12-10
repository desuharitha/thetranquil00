# Owner audio uploads

The local implementation needs a Cloudflare Worker before uploading can work. Frontend hosting continues on GitHub Pages.

## Cloudflare setup

Use the existing Cloudflare account and its Workers Free plan. Review the account plan before deployment. Bind the existing thetranquil00-poc bucket. A native R2 binding supplies storage access inside the Worker, so the browser never receives R2 credentials.

Through Workers & Pages, create a Worker named thetranquil00-upload and use worker/upload.mjs as its module code. Add an R2 bucket binding named MEDIA referencing thetranquil00-poc. Configure these plain-text variables from worker/wrangler.jsonc:

- FIREBASE_PROJECT_ID
- R2_PUBLIC_BASE_URL
- ALLOWED_ORIGINS

Alternatively, worker/wrangler.jsonc supplies the same configuration for an authorized Wrangler deployment. No automatic bucket creation or billing-plan change is required.

After the Worker is deployed, set VITE_UPLOAD_API_URL in ignored .env.local to its HTTPS workers.dev URL, then restart Vite. Use the same name as an Actions repository variable before publishing the frontend.

Existing Firestore rules authorize the owner's Firebase token to read settings/owners and write catalog/metadata. Upload access therefore follows the existing owner list. No service-account key or R2 API token is required.

## Flow and validation

The owner selects an MP3 or M4A up to 25 MiB, supplies a title, album and tags, and submits. The browser checks that it can read the duration, then streams the file through the Worker to R2. The Worker verifies owner access through authenticated Firestore access, validates metadata, extension, content type and declared size, and conditionally creates a unique uploads/ object. The Worker does not inspect codecs, transcode audio or scan file contents.

After storage succeeds, a Firestore subfield PATCH registers the song. The shared catalog listener adds it to the Library on all devices. Playback URLs use the bucket's existing public base URL.

Retries within the same open upload form reuse the ID. Conditional writes preserve existing objects. If catalog registration fails after R2 succeeds, retry without changing fields or closing the form. Closing the page loses the pending ID and file selection. Such an interrupted registration can leave an unlisted R2 object needing owner recovery. There is no automatic deletion.

Selecting or editing another file creates another upload. Content deduplication and resumable multipart uploads are outside this first version. The current shared metadata document is subject to Firestore's 1 MiB document limit.

## Scope and costs

This uploads into the test site's public streaming bucket and shared catalog. It does not copy the song to the Google Drive master collection. Confirm the desired original-file workflow before using this for master ingestion.

R2 storage, bucket operations, Worker requests and Firestore operations consume their respective allowances. Free-tier limits are not a spending cap on billing-enabled services. No new paid plan has been enabled by the local implementation.

## Verification

Run node --test scripts/upload.test.mjs and npm run build.

Before publishing, test one small sample as an owner and verify the file in R2, its Library entry, playback and seeking. Test a non-owner token to confirm rejection, retry behavior and the Android file picker. These cloud integration checks require a deployed Worker and are still pending.

References

- https://developers.cloudflare.com/r2/api/workers/workers-api-reference/
- https://firebase.google.com/docs/firestore/use-rest-api
