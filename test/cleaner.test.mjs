import assert from 'node:assert/strict'
import { lstat, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import test from 'node:test'
import { apply, ArchivedSessionCleaner } from '../index.js'

const SESSION_ID = 'session-11111111-1111-4111-8111-111111111111'
const STALE_ID = 'session-22222222-2222-4222-8222-222222222222'

async function exists(file) {
  try {
    await lstat(file)
    return true
  } catch (error) {
    if (error?.code === 'ENOENT') return false
    throw error
  }
}

async function fixture(options = {}) {
  const base = await mkdtemp(path.join(tmpdir(), 'dsh-archived-cleaner-'))
  const sessionRoot = path.join(base, 'sessions')
  const project = path.join(sessionRoot, '--fixture-project--')
  const cwd = path.join(base, 'project')
  const dir = path.join(project, SESSION_ID)
  const log = path.join(dir, 'session.v4.jsonl')
  const nested = path.join(dir, 'history', 'older.v0.jsonl')
  await mkdir(path.dirname(nested), { recursive: true })
  await mkdir(cwd, { recursive: true })
  await writeFile(log, '{"type":"session"}\n' + 'x'.repeat(2048))
  await writeFile(nested, 'older-history')
  await writeFile(path.join(dir, 'session.lock'), '')

  const snapshot = {
    header: {
      id: SESSION_ID,
      version: 4,
      cwd,
      createdAt: 1_700_000_000_000,
      isSeeded: false,
      delegationDepth: 0,
    },
    location: { kind: options.kind ?? 'jsonl', path: log },
    revision: 'fixture-revision',
  }
  const archived = new Set(options.archived ?? [SESSION_ID, STALE_ID])
  const snapshots = [snapshot]
  const ctx = {
    logger: { info() {}, warn() {}, error() {} },
    get() { return undefined },
    workspaceRegistry: {
      get archivedSessionIds() { return [...archived] },
      list() {
        return [{ id: 'fixture-workspace', title: 'Fixture workspace', path: cwd, sessionIds: [SESSION_ID] }]
      },
      async unarchiveSession(id) { archived.delete(id) },
    },
    sessionPersistence: {
      config: { root: sessionRoot },
      async list() { return snapshots },
      async stat(id) { return snapshots.find(candidate => candidate.header.id === id) },
    },
    sessionQuery: {
      async readTitleSnapshots(ids) {
        return ids.map(sessionId => ({
          sessionId,
          status: 'fulfilled',
          value: { title: { title: 'Cleaner fixture', updatedAt: 1_700_000_123_000 } },
        }))
      },
    },
  }
  return {
    base,
    sessionRoot,
    project,
    cwd,
    dir,
    log,
    snapshot,
    snapshots,
    archived,
    ctx,
    async cleanup() { await rm(base, { recursive: true, force: true }) },
  }
}

test('lists only archived conversations that still own a folder', async () => {
  const f = await fixture()
  try {
    const cleaner = new ArchivedSessionCleaner(f.ctx)
    const result = await cleaner.listArchived()
    assert.equal(result.sessions.length, 1)
    assert.equal(result.sessions[0].id, SESSION_ID)
    assert.equal(result.sessions[0].title, 'Cleaner fixture')
    assert.equal(result.sessions[0].workspaceTitle, 'Fixture workspace')
    assert.equal(result.sessions[0].fileCount, 3)
    assert.ok(result.sessions[0].sizeBytes > 2048)
    assert.equal(path.resolve(result.sessions[0].folderPath), path.resolve(f.dir))
    assert.equal(result.totalFiles, 3)
    assert.deepEqual(result.skipped, [])
  } finally {
    await f.cleanup()
  }
})

test('refuses an unarchived conversation without touching its folder', async () => {
  const f = await fixture({ archived: [STALE_ID] })
  try {
    const cleaner = new ArchivedSessionCleaner(f.ctx)
    await assert.rejects(cleaner.deleteArchived(SESSION_ID), error => error.code === 'not_archived')
    assert.equal(await exists(f.dir), true)
    assert.equal(await exists(f.log), true)
  } finally {
    await f.cleanup()
  }
})

test('rejects a location whose folder does not match the session id', async () => {
  const f = await fixture()
  try {
    const wrongFolder = path.join(f.project, 'some-other-folder')
    await mkdir(wrongFolder, { recursive: true })
    const wrongLog = path.join(wrongFolder, 'session.v4.jsonl')
    await writeFile(wrongLog, 'do not delete')
    f.snapshot.location = { kind: 'jsonl', path: wrongLog }

    const cleaner = new ArchivedSessionCleaner(f.ctx)
    const listed = await cleaner.listArchived()
    assert.equal(listed.sessions.length, 0)
    assert.deepEqual(listed.skipped, [{ sessionId: SESSION_ID, code: 'invalid_location' }])
    await assert.rejects(cleaner.deleteArchived(SESSION_ID), error => error.code === 'invalid_location')
    assert.equal(await exists(wrongLog), true)
    assert.equal(await exists(f.dir), true)
  } finally {
    await f.cleanup()
  }
})

test('recursively removes only the session folder and clears the archive id', async () => {
  const f = await fixture()
  try {
    const cleaner = new ArchivedSessionCleaner(f.ctx)
    const result = await cleaner.deleteArchived(SESSION_ID)
    assert.equal(result.sessionId, SESSION_ID)
    assert.equal(result.removedFiles, 3)
    assert.ok(result.freedBytes > 2048)
    assert.equal(await exists(f.dir), false)
    assert.equal(await exists(f.project), true)
    assert.equal(await exists(f.sessionRoot), true)
    assert.equal(await exists(f.cwd), true)
    assert.equal(f.archived.has(SESSION_ID), false)
    assert.equal(f.archived.has(STALE_ID), true)
    await assert.rejects(cleaner.deleteArchived(SESSION_ID), error => error.code === 'not_archived')
  } finally {
    await f.cleanup()
  }
})

test('refuses a non-JSONL backend before deleting anything', async () => {
  const f = await fixture({ kind: 'sqlite' })
  try {
    const cleaner = new ArchivedSessionCleaner(f.ctx)
    await assert.rejects(cleaner.listArchived(), error => error.code === 'unsupported_backend')
    await assert.rejects(cleaner.deleteArchived(SESSION_ID), error => error.code === 'unsupported_backend')
    assert.equal(await exists(f.dir), true)
    assert.equal(f.archived.has(SESSION_ID), true)
  } finally {
    await f.cleanup()
  }
})

function makeRequest(method, headers, body) {
  const req = Readable.from(body === undefined ? [] : [Buffer.from(body)])
  req.method = method
  req.headers = headers
  return req
}

function makeResponse() {
  return {
    statusCode: 200,
    headers: {},
    writableEnded: false,
    body: '',
    setHeader(name, value) { this.headers[name.toLowerCase()] = value },
    end(value = '') { this.body += value; this.writableEnded = true },
  }
}

test('HTTP routes enforce owner, origin, method, JSON content type, and archival', async () => {
  const f = await fixture()
  const routes = new Map()
  let listed = false
  f.ctx.webServer = {
    protocol: 'http:',
    getOrigin: () => 'http://127.0.0.1:1234',
    register(route) {
      routes.set(route.path, route)
      return () => routes.delete(route.path)
    },
  }
  f.ctx.effect = fn => fn()
  const originalList = f.ctx.workspaceRegistry.list.bind(f.ctx.workspaceRegistry)
  f.ctx.workspaceRegistry.list = () => { listed = true; return originalList() }
  apply(f.ctx)
  const listRoute = routes.get('/api/archived-session-cleaner/sessions')
  const deleteRoute = routes.get('/api/archived-session-cleaner/delete')
  const host = '127.0.0.1:1234'
  const owner = { principal: { kind: 'owner' } }

  try {
    assert.ok(listRoute && deleteRoute)
    assert.equal(routes.size, 2)

    let res = makeResponse()
    await listRoute.handler(makeRequest('GET', { host }), res, { principal: { kind: 'guest' } })
    assert.equal(res.statusCode, 403)
    assert.equal(JSON.parse(res.body).error.code, 'forbidden')
    assert.equal(listed, false)

    res = makeResponse()
    await listRoute.handler(makeRequest('GET', { host, origin: 'https://evil.invalid' }), res, owner)
    assert.equal(res.statusCode, 403)

    res = makeResponse()
    await deleteRoute.handler(makeRequest('GET', { host, origin: 'http://127.0.0.1:1234' }), res, owner)
    assert.equal(res.statusCode, 405)
    assert.equal(res.headers.allow, 'POST')
    assert.equal(await exists(f.dir), true)

    res = makeResponse()
    await deleteRoute.handler(makeRequest('POST', {
      host,
      origin: 'http://127.0.0.1:1234',
      'content-type': 'text/plain',
    }, JSON.stringify({ sessionId: SESSION_ID })), res, owner)
    assert.equal(res.statusCode, 415)
    assert.equal(await exists(f.dir), true)

    res = makeResponse()
    await listRoute.handler(makeRequest('GET', { host, origin: 'http://127.0.0.1:1234' }), res, owner)
    assert.equal(res.statusCode, 200)
    const listing = JSON.parse(res.body)
    assert.equal(listing.ok, true)
    assert.equal(listing.sessions.length, 1)
    assert.deepEqual(listing.skipped, [])
    assert.equal(listed, true)

    res = makeResponse()
    await deleteRoute.handler(makeRequest('POST', {
      host,
      origin: 'http://127.0.0.1:1234',
      'content-type': 'application/json; charset=utf-8',
    }, JSON.stringify({ sessionId: SESSION_ID })), res, owner)
    assert.equal(res.statusCode, 200)
    const deleted = JSON.parse(res.body)
    assert.equal(deleted.ok, true)
    assert.equal(deleted.sessionId, SESSION_ID)
    assert.equal(await exists(f.dir), false)
    assert.equal(f.archived.has(SESSION_ID), false)

    res = makeResponse()
    await deleteRoute.handler(makeRequest('POST', {
      host,
      origin: 'http://127.0.0.1:1234',
      'content-type': 'application/json',
    }, JSON.stringify({ sessionId: SESSION_ID })), res, owner)
    assert.equal(res.statusCode, 409)
    assert.equal(JSON.parse(res.body).error.code, 'not_archived')

    const stored = await readFile(path.join(f.sessionRoot, '.keep'), 'utf8').catch(() => undefined)
    assert.equal(stored, undefined)
  } finally {
    await f.cleanup()
  }
})
