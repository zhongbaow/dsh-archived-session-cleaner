# Archived session cleaner: feature guide

[中文](FUNCTIONS.zh.md) | [Back to README](../README.md)

## Purpose

DSH's native **Archive** action hides a conversation from the normal sidebar list, but it leaves the session folder and its files on disk. This plugin adds an **Archived cleanup** entry to the left sidebar and a management page that permanently removes archived conversation folders.

## Features

- Registers a global **Archived cleanup** sidebar row with a trash-can icon.
- Opens a standalone main-panel page; it does not require an open conversation.
- Lists only conversations that are currently archived and still have a verified JSONL session folder.
- Shows conversation title, workspace, updated time, file count, disk size, and full session-folder path.
- Provides manual refresh and localized Chinese/English copy.
- Requires a second confirmation that shows the title, workspace, and exact folder path; cancellation is focused by default and focus stays trapped in the dialog.
- Shows an indeterminate progress bar and disables controls while deleting.
- Reports success, failure, skipped/uncheckable entries, and partial-success warnings distinctly.
- Removes the archive ID after a successful folder deletion.
- Moves focus to the result notice so keyboard and screen-reader users receive the outcome.

## Deletion flow

1. The Host route checks an authenticated owner Peer, same-origin browser request, `POST`, `application/json`, and an 8 KiB body limit.
2. The session must be in `workspaceRegistry.archivedSessionIds`.
3. `sessionPersistence.stat()` must return a JSONL location. Its filename must match `session.v<number>.jsonl` or the `.zstd` form.
4. Real paths are resolved against `sessionPersistence.config.root`. The session folder must be exactly two levels below that root, its basename must equal the session ID, the log must be directly inside it, and the folder must not be a symlink.
5. A live agent is given up to 1.5 seconds to become idle; a live session is flushed through `sessions.flush()`.
6. The verified folder is removed with recursive `fs.rm` and retries. Success is only reported after `lstat` confirms `ENOENT`.
7. `workspaceRegistry.unarchiveSession()` clears the archived ID. A failure here is returned as a warning, not as a clean success.

Only `<session-root>/<project>/<sessionId>` is removed. Project working directories, workspace directories, parent project folders, attachment storage, and other conversations are outside the deletion target.

## HTTP API

### `GET /api/archived-session-cleaner/sessions`

Returns `{ ok, sessions, skipped, totalBytes, totalFiles, generatedAt }`. Each session includes `id`, `title`, `workspaceTitle`, `workspacePath`, `updatedAt`, `sizeBytes`, `fileCount`, and `folderPath`. Invalid or unreadable entries appear in `skipped` with a `sessionId` and `code`.

### `POST /api/archived-session-cleaner/delete`

Request: `{ "sessionId": "session-..." }` with `Content-Type: application/json`.

Returns `{ ok, sessionId, deletedPath, freedBytes, removedFiles, warning? }`.

Failure codes: `forbidden`, `invalid_request`, `not_archived`, `not_found`, `unsupported_backend`, `invalid_location`, `session_busy`, `delete_failed`, `unsupported_media_type`, `payload_too_large`, `method_not_allowed`, `internal_error`.

## Security and limitations

- Owner Peer, same-origin check, JSON POST, and archived-state check are all enforced on the Host.
- Only the per-session-folder JSONL backend is supported; other backends return `unsupported_backend` and nothing is deleted.
- No agent tool is registered. Deletion is user-driven.
- Deletion is permanent; there is no plugin trash or Recycle Bin copy.
- On Windows, an open file handle can cause `delete_failed`; close the process using the file and retry.
- The native sidebar can cache the deleted conversation as a gray archived row until DSH is reopened. The folder and archive ID are already gone at that point.

## Install and test

Install this directory through **Plugins → Add plugin** or `plugin_manager install_bundle` with the repository's absolute path.

Run the automated suite:

```powershell
node --test test/cleaner.test.mjs
```

The six tests cover listing, unarchived refusal, folder-name validation, recursive deletion and archive cleanup, non-JSONL refusal, and HTTP route authorization/validation.

See the [Chinese feature guide](FUNCTIONS.zh.md) for the complete specification, response examples, and the recorded end-to-end verification.
