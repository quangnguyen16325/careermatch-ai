# Private CV storage API — CM-045

Implemented for ACTIVE STUDENT sessions. Base: `/api/v1/students/me/cvs`.
Use Bearer authentication on every request. Employer/Admin roles have no implicit access.
Ownership comes from the session; clients cannot supply a student/owner ID or storage key.

## Routes

- `POST /`: multipart/form-data containing exactly one `file` and no other fields. PDF or DOCX, up to **10 MiB**. Returns 201 with metadata. A Student profile must already exist (otherwise 404).
- `GET /?page=1&pageSize=20`: own active metadata only, `{items,page,pageSize,total}`. Page starts at 1; pageSize is 1–100. Sort: createdAt descending, then ID descending.
- `GET /:cvId/download`: own bytes, validated MIME type, `Content-Disposition: attachment` with safely encoded original filename, `Cache-Control: no-store`, and `X-Content-Type-Options: nosniff`. Fetch with Authorization and create a temporary blob URL in the frontend; do not navigate to an unauthenticated public URL.
- `DELETE /:cvId`: 204 after bytes and metadata/derived analyses have been removed. Unknown/foreign/already removed IDs return the same 404. A QUEUED/PROCESSING analysis produces 409 `CV_ANALYSIS_IN_PROGRESS`.

Metadata contains exactly `id`, `originalName`, `mimeType`, `sizeBytes`, `createdAt`.
Storage paths/keys, Student/account IDs and analysis contents are excluded.
Lists, uploads, downloads, deletes and error responses use `Cache-Control: no-store`.

## Validation and errors

Submitted filename extension and MIME must agree with detected structure:

- PDF: PDF version header and terminal EOF marker.
- DOCX: a valid bounded ZIP package containing `[Content_Types].xml` with the main Word document content type and `word/document.xml` with a document root. Reject encrypted entries, macro payloads/types, duplicate or traversal paths, unsupported compression, more than 256 entries, more than 20 MiB total expanded bytes, or main XML parts exceeding 1 MiB. Every entry is streamed and counted without extracting it to a filesystem path.
- Filenames cannot contain path separators, control characters or bidirectional override characters, and are limited to 180 characters. The filename never controls the on-disk location.

Missing/multiple files, extra form fields or invalid pagination: 400.
Multipart size over 10 MiB: 413 `FILE_TOO_LARGE`.
Mismatched/unsupported/malformed content: 415 `UNSUPPORTED_CV_TYPE`.
Missing/expired sessions: 401; wrong role or suspended account: 403.
Missing, foreign or malformed identifiers: 404 `RESOURCE_NOT_FOUND`.
Storage failure: 503 `CV_STORAGE_UNAVAILABLE`, without private filesystem details.
Errors have the shared envelope with requestId/X-Request-Id.

These checks identify a supported document container; they are not an antivirus scan or a guarantee that every downstream PDF/Word parser can process its contents. Downloads are attachments; do not render untrusted documents as HTML. Text extraction and AI analysis are separate tasks and must report unreadable documents safely. Upload does not queue an analysis or modify profile skills.

## Private persistence and recovery

`CV_STORAGE_PATH` resolves to a private directory (local default `.data/cvs`). Docker already mounts the named `cv_data` volume at `/app/.data/cvs`. CV bytes persist across ordinary `docker compose down/up`; `down -v` removes volumes. Never expose this directory through a static web server. API replicas need the same private storage volume/backend.

Storage keys are server-generated random UUIDs. Files are created exclusively with mode 0600; newly created storage directories use 0700. Reads reject symlinks, non-regular files and size mismatches. Never place CV bytes in Git, logs or a public object bucket.

Upload writes private bytes before committing metadata and a `CV_UPLOADED` audit event in one database transaction. A transaction failure removes the new file. A crash between the filesystem write and database commit can leave an unreferenced private file; failed compensation emits a generic operational error. Operators must reconcile unreferenced UUID files against `Cv.storageKey` with a conservative age threshold and backup policy; automatic crash reconciliation is outside this delivery.

Deletion locks the Cv row, checks ownership and active analyses, then commits a `deletedAt` tombstone and one `CV_DELETED` audit event. Tombstoned CVs immediately disappear from lists, downloads and existing ownership helpers. The service unlinks bytes, then deletes metadata; analysis rows cascade only after successful byte cleanup. If unlink fails, return 503 and retain the tombstone; the owner may retry the same DELETE. A retry can finish after a process crash or database failure without issuing another audit event. Missing bytes are treated as already cleaned. After successful removal, subsequent DELETE returns 404.

Future analysis creation/worker transitions must lock this same Cv row and reject tombstones before queueing or reading. This contract is necessary to serialize analysis starts with deletion; CM-045 does not expose analysis creation endpoints.

Audit entries record actor/action/CV ID, not filenames, document contents or storage keys. Deploy the additive `20261123020000_cv_deletion_tombstone` migration before running this API. Back up database metadata and private file storage together. Per-account storage quotas, malware scanning and object-store lifecycle automation remain operational follow-ups.

## Verification and frontend handoff

Unit tests cover file structure, ZIP expansion/macro rejection, private file permissions, path/symlink protection, compensation, tombstone retry and active-analysis checks. HTTP tests exercise real Nest guards/interceptors/ValidationPipe with mocked domain persistence to verify role/session enforcement, multipart limits, injection, pagination, UUID validation and attachment headers.

The disposable Docker regression runs the built HTTP API against real PostgreSQL and the private filesystem, with real session records. It verifies PDF/DOCX upload, exact downloaded bytes, metadata privacy, cross-owner/role denial, malformed and oversized files, active-analysis conflicts, cascade deletion and genuine filesystem-failure/retry behavior with one audit event:

```bash
docker compose exec -T -e CV_STORAGE_TEST_DISPOSABLE=1 api node test/cv-storage.database.mjs
```

Run only on an isolated development/CI stack. The script creates and removes synthetic accounts/documents and must not be run against shared or production data.

Frontend: send `FormData` with key `file` (let the browser set the multipart boundary), use the shared authenticated API layer, refresh the CV list after upload/delete, and handle 409/413/415/503 explicitly. Do not automatically retry file uploads, since that can create duplicate documents. Display analysis status separately from successful file storage.
