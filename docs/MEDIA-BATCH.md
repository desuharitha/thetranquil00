# Local media batch CLI

Node 22+; built-in Node modules only, no AI calls, no new packages, no paid APIs, no cloud writes. Reuses the existing r2-catalog.json, stable Drive IDs and MEDIA_TYPES. Record fields follow the existing media-service contract; the UI/service is intentionally not switched to generated data in this milestone.

## Commands

    npm run media:scan
    npm run media:validate
    npm run media:report
    npm run media:sync -- --dry-run
    npm run media:sync
    npm run media:test

Default source in media.config.json is samples: imports the existing three R2 proof-of-concept entries as copies of Drive originals. No network or credentials needed. r2-catalog.json remains read-only and unchanged.

Outputs (all ignored by Git):
- .media/candidate.json — complete last successful scan, validated before writing
- .media/catalog.json — synchronized local catalog; never overwritten until validation passes
- .media/report.json — counts, folders, missing metadata, errors/warnings
- .media/drive-cache.json — cached Drive metadata (live mode only)

scan generates candidate data, not the active catalog. sync only consumes the candidate; it does not rescan, upload, delete or update cloud objects. Dry-run reads candidate/current data and prints changes without writing anything. Unchanged sync does not rewrite catalog.json. Changing source scope is rejected if an existing catalog uses another source; choose a separate outputDir via a separate --config file for samples vs live collection. Removed IDs mean LOCAL catalog removals only.

## Live Drive discovery (optional)

Set DRIVE_ACCESS_TOKEN or DRIVE_API_KEY in the process environment using your preferred credential manager, never a CLI argument or tracked file:

    npm run media:scan -- --source drive
    npm run media:scan -- --source drive --refresh

Token takes precedence. Access must permit listing the configured folder. Browser-referrer-restricted keys generally do not work from a Node CLI; do not weaken the production browser key. Use an appropriately scoped read-only token/environment credential. Credentials are sent only as headers to the fixed official Drive API host; never saved or printed. This tool does not obtain OAuth consent or refresh tokens.

Traverses nested folders and paginated results, filters supported audio/video metadata, and merges playable copies only by stable ID with r2-catalog.json. It never synthesizes a Drive stream URL. Private/session thumbnails are not imported from Drive; absent values stay null. Duration uses videoMediaMetadata when returned; audio duration is often unavailable and is not guessed or extracted by downloading files.

Requests are serial with configured spacing and a hard request bound. Network failures, 429 and 5xx retry up to 4 attempts with exponential backoff. Retry-After is respected; cooldowns over 30 seconds stop the scan rather than retry too early or block indefinitely. Authentication, permission and other 4xx failures stop immediately. Partial scans cannot replace candidate/catalog. Files.list metadata is cached per folder for 15 minutes by default; --refresh bypasses that TTL to detect recent additions/removals. The scan still validates and reuses prior optional metadata and detects unchanged normalized records; no media bodies are downloaded or reprocessed.

## Offline authorized snapshots

    npm run media:scan -- --source snapshot --snapshot path/to/export.json

Input: a files array or {"files":[...]}; entries use Drive metadata fields id, name, mimeType, size, modifiedTime, optional folderId/sourceFolder, duration (seconds), videoMediaMetadata.durationMillis, thumbnailUrl. Export must cover the intended scan scope; snapshot mode cannot determine whether your export is complete. Do not use a diagnostic JSONL event log as a snapshot. Use a separate outputDir for snapshot scope.

## Validation and model

Stable id/sourceId are original Drive file IDs, sourceProvider is google-drive, artist is Tranquil. Fields include title, mediaType, mimeType, folderId, sourceFolder, collection, playlistIds, playbackUrl, duration, thumbnailUrl, artworkUrl, size, modifiedTime and deterministic fingerprint. R2 URL is linked as a playback copy without replacing the original provider identity. Missing duration, artwork, or playback is not fabricated. No mock UI recordings are imported.

Duplicate IDs/source IDs/playback URLs, incompatible or unsupported MIME types, malformed metadata and unsafe URLs reject sync. Repeated titles within a folder are warnings because different recordings can share a name. HTTPS URL validation rejects embedded credentials and common token/key/signed URL query parameters. It validates configuration only: it does not claim codecs, public availability, CORS, range support or real-device playback work. No network media validation is automatic.

## Verified locally

Existing three samples: 1 audio, 2 videos, 3 R2 playback URLs; zero validation errors, six warnings (three missing durations, three missing thumbnails). Repeated scan/sync reports 3 unchanged and zero catalog changes. Tests cover normalization, duplicate/credential rejection, diff/removals, bounded transient retry/nested cache, and dry-run/failed-sync preservation. Production build passes. Live Drive scan not exercised against an account in this milestone; retry/cache traversal tested with mocked HTTP responses. No deployment or merge.
