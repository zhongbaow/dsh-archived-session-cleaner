# Archived session cleaner

[中文](README.zh.md) | [Full feature guide](docs/FUNCTIONS.en.md)

DeepSeek Harness can archive a conversation, but the archive keeps its session folder on disk. This plugin adds a **Archived cleanup** entry to the left sidebar and a management page for permanently removing those folders.

## Features

- Left-sidebar global **Archived cleanup** entry with a trash-can icon.
- Lists only archived conversations that still own a verified JSONL session folder.
- Shows conversation title, workspace, last update, file count, disk usage, and full session-folder path.
- Permanent deletion with a second confirmation that names the exact folder and cannot be undone.
- In-page progress, success, failure, partial-success, and skipped-entry feedback.
- Keyboard-accessible confirmation dialog with focus trapping and focus return to the result notice.
- Chinese and English UI with theme-token styling for light and dark modes.
- Host-side owner, same-origin, HTTP method, JSON content type, archive-state, backend, and path checks.

## Usage

1. Archive a conversation with the native DSH menu.
2. Open **Archived cleanup** in the left sidebar.
3. Review the archived conversations, choose **Delete permanently**, and confirm in the dialog.
4. DSH removes the conversation's session folder and every file inside it, removes the archived id from the workspace registry, and refreshes the page list.

Only conversations that are currently archived are listed and accepted by the delete endpoint. The native Archive and Unarchive actions stay unchanged.

## Installation

In DSH, open **Plugins → Add plugin** and choose this repository directory. Equivalently, an authorized Agent can run `plugin_manager install_bundle` with the repository's absolute path.

After installation, open **Archived cleanup** in the left sidebar. See [docs/FUNCTIONS.en.md](docs/FUNCTIONS.en.md) for the complete feature and API specification.

## What deletion does

- Resolves the stored JSONL artifact through `sessionPersistence` and verifies that its session-owned folder sits exactly two levels below the configured session root.
- Requires the basename of that folder to equal the session id and confirms that the requesting browser is the local Harness owner.
- Waits for any live agent to become idle, flushes the session handle, recursively removes the verified folder, and confirms that the folder no longer exists.
- Calls `workspaceRegistry.unarchiveSession` afterwards to clear the archived id. Stale workspace accounting ids are filtered out by DSH on the next start.

## Safety and limitations

- Deletion is permanent. Nothing is moved to the DSH trash or the operating system Recycle Bin.
- The plugin is deliberately restricted to the per-session-folder JSONL backend (`sessionPersistence.config.root`). Other backends receive `unsupported_backend` and nothing is deleted.
- The cleanup route requires an authenticated owner Peer, same-origin browser requests, and a JSON POST for deletion. Non-archived sessions, unknown sessions, path-check failures, and requests from non-owner Peers are refused.
- If an archived entry cannot be read or fails its folder check, the page reports it as skipped and shows a warning instead of claiming that no archived conversations exist. Nothing is deleted for a skipped entry.
- If DSH still caches the deleted conversation as a gray archived row in the native sidebar, reopen DSH. The folder and archive id are already gone; a restart rebuilds the native list from stored sessions.
- Project working directories, workspace directories, attachments, and other conversations are never targeted.
- If Windows still holds a session file open, deletion reports an error and the page refreshes to show the real remaining state. Close the process using the file and retry.
- The plugin does not add an agent tool; the cleanup page is user-driven and confirmation stays in the UI.

## Package layout

- `index.js` — Host plugin: two HTTP routes under `/api/archived-session-cleaner`, list and delete implementation.
- `client.js` — dynamic Client module registering the sidebar entry and main panel.
- `cordis.patch.yml` — inserts the Host row.
- `locale/en.json`, `locale/zh.json`, `icon.svg` — Plugin Manager metadata and artwork.
- `docs/FUNCTIONS.en.md`, `docs/FUNCTIONS.zh.md` — complete feature documentation.
- `test/cleaner.test.mjs` — six automated unit and route tests.

## Tests

```powershell
node --test test/cleaner.test.mjs
```
