import { lstat, readdir, realpath, rm } from 'node:fs/promises'
import path from 'node:path'

const ROUTE_BASE = '/api/archived-session-cleaner'
const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{2,127}$/
const LOG_FILE = /^session\.v\d+\.jsonl(?:\.zstd)?$/i
const MAX_BODY_BYTES = 8 * 1024
const MAX_WALK_ENTRIES = 50_000

class CleanerError extends Error {
  constructor(code, status, message = code) {
    super(message)
    this.name = 'ArchivedSessionCleanerError'
    this.code = code
    this.status = status
  }
}

export class ArchivedSessionCleaner {
  constructor(ctx) {
    this.ctx = ctx
    this.deleteTail = Promise.resolve()
  }

  enqueueDelete(operation) {
    const run = this.deleteTail.then(operation, operation)
    this.deleteTail = run.then(() => undefined, () => undefined)
    return run
  }

  async listArchived() {
    const archivedIds = [...new Set(this.ctx.workspaceRegistry.archivedSessionIds)]
    if (archivedIds.length === 0) return { sessions: [], skipped: [], totalBytes: 0, totalFiles: 0 }

    const snapshots = await this.ctx.sessionPersistence.list()
    const snapshotById = new Map(snapshots.map(snapshot => [snapshot.header.id, snapshot]))
    const existing = archivedIds.map(id => snapshotById.get(id)).filter(Boolean)
    if (existing.length === 0) return { sessions: [], skipped: [], totalBytes: 0, totalFiles: 0 }

    // A missing per-session location means the backend does not own a folder
    // that this plugin can safely remove. Refuse the whole view instead of
    // presenting delete buttons that could only fail.
    for (const snapshot of existing) {
      if (snapshot.location === undefined) {
        throw new CleanerError(
          'unsupported_backend',
          409,
          'the active session backend has no per-session artifact location',
        )
      }
      if (snapshot.location.kind !== 'jsonl') {
        throw new CleanerError(
          'unsupported_backend',
          409,
          `the active session backend is "${snapshot.location.kind}", not per-folder JSONL`,
        )
      }
    }

    const titles = await this.readTitles(existing.map(snapshot => snapshot.header.id))
    const workspaces = this.ctx.workspaceRegistry.list().map(workspace => ({
      id: workspace.id,
      title: workspace.title,
      path: workspace.path,
      sessionIds: workspace.sessionIds,
    }))
    const normalizedWorkspacePaths = workspaces.map(workspace => ({
      workspace,
      path: normalizeForCompare(workspace.path),
    }))

    const sessions = []
    const skipped = []
    for (const snapshot of existing) {
      const id = snapshot.header.id
      let folder
      try {
        folder = await this.resolveSessionFolder(id, snapshot)
      } catch (error) {
        skipped.push({ sessionId: id, code: error instanceof CleanerError ? error.code : 'invalid_location' })
        this.ctx.logger.warn('archived-session-cleaner: skipped %s while listing: %s', id, String(error))
        continue
      }
      const stats = await folderStats(folder.dir)
      const workspace = workspaces.find(candidate => candidate.sessionIds.includes(id))
        ?? normalizedWorkspacePaths.find(candidate =>
          snapshot.header.cwd !== undefined
          && candidate.path === normalizeForCompare(snapshot.header.cwd))?.workspace
      const title = titles.get(id)?.title ?? null
      const updatedAt = Math.max(
        numericTime(snapshot.header.createdAt),
        numericTime(titles.get(id)?.updatedAt),
        stats.latestMtime,
      )
      sessions.push({
        id,
        title,
        workspaceTitle: workspace?.title ?? null,
        workspacePath: workspace?.path ?? snapshot.header.cwd ?? null,
        updatedAt,
        sizeBytes: stats.bytes,
        fileCount: stats.files,
        folderPath: folder.dir,
      })
    }
    sessions.sort((left, right) => right.updatedAt - left.updatedAt || left.id.localeCompare(right.id))
    return {
      sessions,
      skipped,
      totalBytes: sessions.reduce((total, session) => total + session.sizeBytes, 0),
      totalFiles: sessions.reduce((total, session) => total + session.fileCount, 0),
    }
  }

  async deleteArchived(rawSessionId) {
    if (typeof rawSessionId !== 'string' || !SESSION_ID.test(rawSessionId)) {
      throw new CleanerError('invalid_request', 400, 'a valid sessionId is required')
    }
    return this.enqueueDelete(async () => {
      const sessionId = rawSessionId
      if (!this.ctx.workspaceRegistry.archivedSessionIds.includes(sessionId)) {
        throw new CleanerError('not_archived', 409, 'only archived sessions can be deleted')
      }

      const snapshot = await this.ctx.sessionPersistence.stat(sessionId)
      if (snapshot === undefined) {
        throw new CleanerError('not_found', 404, 'the stored session no longer exists')
      }
      const folder = await this.resolveSessionFolder(sessionId, snapshot)
      await this.settleWrites(sessionId)
      const before = await folderStats(folder.dir)

      let removalError
      try {
        await rm(folder.dir, {
          recursive: true,
          force: false,
          maxRetries: 8,
          retryDelay: 120,
        })
      } catch (error) {
        removalError = error
      }

      let existsAfter = true
      try {
        await lstat(folder.dir)
      } catch (error) {
        if (error?.code === 'ENOENT') existsAfter = false
        else throw error
      }
      if (existsAfter) {
        throw new CleanerError(
          'delete_failed',
          500,
          `could not remove the session folder: ${errorText(removalError)}`,
        )
      }

      let warning
      try {
        // Removing the archived id prevents the archived filter from retaining
        // a ghost entry. Unarchiving performs no session-existence check.
        await this.ctx.workspaceRegistry.unarchiveSession(sessionId)
      } catch (error) {
        warning = 'archive_entry_cleanup_failed'
        this.ctx.logger.warn(
          'archived-session-cleaner: removed %s but could not clear its archive id: %s',
          folder.dir,
          String(error),
        )
      }

      return {
        sessionId,
        deletedPath: folder.dir,
        freedBytes: before.bytes,
        removedFiles: before.files,
        warning,
      }
    })
  }

  async readTitles(ids) {
    const map = new Map()
    if (ids.length === 0 || typeof this.ctx.sessionQuery?.readTitleSnapshots !== 'function') return map
    try {
      const results = await this.ctx.sessionQuery.readTitleSnapshots(ids)
      for (const result of results) {
        if (result.status === 'fulfilled' && result.value.title !== undefined) {
          map.set(result.sessionId, result.value.title)
        }
      }
    } catch (error) {
      this.ctx.logger.warn('archived-session-cleaner: title lookup failed: %s', String(error))
    }
    return map
  }

  async settleWrites(sessionId) {
    const agent = this.ctx.get('agents')?.get(sessionId)
    if (agent !== undefined && typeof agent.whenIdle === 'function') {
      let timer
      const idle = await Promise.race([
        Promise.resolve(agent.whenIdle()).then(() => true, () => true),
        new Promise(resolve => { timer = setTimeout(() => resolve(false), 1500) }),
      ])
      clearTimeout(timer)
      if (!idle) {
        throw new CleanerError('session_busy', 409, 'the archived session is still settling its writes')
      }
    }
    const session = this.ctx.get('sessions')?.get(sessionId)
    if (session !== undefined) await this.ctx.get('sessions').flush(session)
  }

  async resolveSessionFolder(sessionId, snapshot) {
    if (snapshot.header.id !== sessionId) {
      throw new CleanerError('invalid_location', 409, 'snapshot identity does not match the requested session')
    }
    const location = snapshot.location
    if (location === undefined) {
      throw new CleanerError('not_found', 404, 'the session has no materialized folder')
    }
    if (location.kind !== 'jsonl') {
      throw new CleanerError('unsupported_backend', 409, 'only the per-folder JSONL backend is supported')
    }
    const configuredRoot = this.ctx.sessionPersistence.config?.root
    if (typeof configuredRoot !== 'string' || configuredRoot.length === 0) {
      throw new CleanerError('unsupported_backend', 409, 'the JSONL session root is unavailable')
    }

    const artifactPath = path.resolve(location.path)
    const rawDir = path.dirname(artifactPath)
    if (path.basename(rawDir) !== sessionId || !LOG_FILE.test(path.basename(artifactPath))) {
      throw new CleanerError('invalid_location', 409, 'the artifact path is not a session-owned folder')
    }

    const root = await realpath(path.resolve(configuredRoot)).catch(() => {
      throw new CleanerError('invalid_location', 409, 'the configured session root cannot be resolved')
    })
    const dir = await realpath(rawDir).catch(() => {
      throw new CleanerError('not_found', 404, 'the session folder cannot be resolved')
    })
    const artifact = await realpath(artifactPath).catch(() => {
      throw new CleanerError('not_found', 404, 'the session artifact cannot be resolved')
    })
    const relative = path.relative(root, dir)
    const parts = relative.split(path.sep)
    if (
      relative === ''
      || path.isAbsolute(relative)
      || parts.length !== 2
      || parts[0] === '..'
      || parts[1] !== sessionId
      || path.basename(dir) !== sessionId
      || path.dirname(artifact) !== dir
      || !LOG_FILE.test(path.basename(artifact))
    ) {
      throw new CleanerError(
        'invalid_location',
        409,
        'the session folder is outside the configured root or does not match its session id',
      )
    }
    const entry = await lstat(dir)
    if (!entry.isDirectory() || entry.isSymbolicLink()) {
      throw new CleanerError('invalid_location', 409, 'the session folder is not a regular directory')
    }
    return { dir, artifact }
  }
}

async function folderStats(root) {
  let bytes = 0
  let files = 0
  let latestMtime = 0
  const pending = [root]
  while (pending.length > 0) {
    const dir = pending.pop()
    const entries = await readdir(dir, { withFileTypes: true })
    for (const entry of entries) {
      if (files >= MAX_WALK_ENTRIES) return { bytes, files, latestMtime }
      const fullPath = path.join(dir, entry.name)
      if (entry.isSymbolicLink()) continue
      if (entry.isDirectory()) {
        pending.push(fullPath)
      } else if (entry.isFile()) {
        const info = await lstat(fullPath)
        bytes += info.size
        files += 1
        latestMtime = Math.max(latestMtime, info.mtimeMs)
      }
    }
  }
  return { bytes, files, latestMtime }
}

function normalizeForCompare(value) {
  return String(value).replaceAll('/', '\\').replace(/\\+$/u, '').toLowerCase()
}

function numericTime(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return 0
}

function errorText(error) {
  if (error instanceof Error) return error.message
  return String(error)
}

function sendJson(res, status, value, extraHeaders = {}) {
  if (res.writableEnded) return
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  for (const [name, headerValue] of Object.entries(extraHeaders)) res.setHeader(name, headerValue)
  res.end(JSON.stringify(value))
}

function sendFailure(res, error, logger) {
  if (error instanceof CleanerError) {
    const headers = error.status === 405 ? { Allow: error.allow ?? '' } : {}
    sendJson(res, error.status, {
      ok: false,
      error: { code: error.code, message: error.message },
    }, headers)
    return
  }
  logger.error('archived-session-cleaner: request failed: %s', String(error))
  sendJson(res, 500, {
    ok: false,
    error: { code: 'internal_error', message: 'unexpected cleaner failure' },
  })
}

async function readJsonBody(req) {
  const mediaType = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase()
  if (mediaType !== 'application/json') {
    throw new CleanerError('unsupported_media_type', 415, 'Content-Type must be application/json')
  }
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) {
      throw new CleanerError('payload_too_large', 413, 'request body is too large')
    }
    chunks.push(Buffer.from(chunk))
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('body must be a JSON object')
    }
    return parsed
  } catch (error) {
    throw new CleanerError('invalid_request', 400, `invalid JSON body: ${errorText(error)}`)
  }
}

function assertRequestAllowed(ctx, req, peer) {
  if (peer?.principal?.kind !== 'owner') {
    throw new CleanerError('forbidden', 403, 'only the local Harness owner may manage archived sessions')
  }
  const fetchSite = req.headers['sec-fetch-site']
  if (typeof fetchSite === 'string' && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    throw new CleanerError('forbidden', 403, 'cross-site requests are refused')
  }
  const originHeader = req.headers.origin
  if (typeof originHeader === 'string' && originHeader.length > 0) {
    let origin
    try {
      origin = new URL(originHeader).origin
    } catch {
      throw new CleanerError('forbidden', 403, 'invalid Origin')
    }
    const allowed = new Set()
    try {
      allowed.add(new URL(`${ctx.webServer.protocol}//${req.headers.host}`).origin)
    } catch {}
    try {
      allowed.add(new URL(ctx.webServer.getOrigin()).origin)
    } catch {}
    if (!allowed.has(origin)) {
      throw new CleanerError('forbidden', 403, 'cross-origin requests are refused')
    }
  }
}

export const inject = ['webServer', 'workspaceRegistry', 'sessionPersistence', 'sessionQuery']

export function apply(ctx) {
  const cleaner = new ArchivedSessionCleaner(ctx)

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_BASE}/sessions`,
    handler: async (req, res, peer) => {
      try {
        assertRequestAllowed(ctx, req, peer)
        if (req.method !== 'GET') {
          const error = new CleanerError('method_not_allowed', 405, 'use GET')
          error.allow = 'GET'
          throw error
        }
        const result = await cleaner.listArchived()
        sendJson(res, 200, { ok: true, ...result, generatedAt: Date.now() })
      } catch (error) {
        sendFailure(res, error, ctx.logger)
      }
    },
  }), 'archived-session-cleaner: list route')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_BASE}/delete`,
    handler: async (req, res, peer) => {
      try {
        assertRequestAllowed(ctx, req, peer)
        if (req.method !== 'POST') {
          const error = new CleanerError('method_not_allowed', 405, 'use POST')
          error.allow = 'POST'
          throw error
        }
        const body = await readJsonBody(req)
        const result = await cleaner.deleteArchived(body.sessionId)
        sendJson(res, 200, { ok: true, ...result })
      } catch (error) {
        sendFailure(res, error, ctx.logger)
      }
    },
  }), 'archived-session-cleaner: delete route')
}
