import assert from 'node:assert/strict'
import { afterEach, describe, test } from 'node:test'
import WebSocket from 'ws'
import { createCollabServer, parseRoomName } from './server.js'

let activeServer = null

afterEach(async () => {
  if (activeServer) {
    const { docs, close } = activeServer
    await close()
    for (const [name, doc] of docs.entries()) {
      doc.destroy()
      docs.delete(name)
    }
    activeServer = null
  }
})

async function startTestServer(options = {}) {
  const instance = createCollabServer(options)
  activeServer = instance
  await new Promise((resolve) => instance.server.listen(0, '127.0.0.1', resolve))
  const { port } = instance.server.address()
  return { ...instance, port, baseUrl: `http://127.0.0.1:${port}`, wsUrl: `ws://127.0.0.1:${port}` }
}

function connectWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url)
    ws.once('open', () => resolve(ws))
    ws.once('error', reject)
  })
}

function closeWs(ws) {
  return new Promise((resolve) => {
    if (ws.readyState === WebSocket.CLOSED) return resolve()
    ws.once('close', resolve)
    ws.close()
  })
}

async function waitFor(predicate, timeoutMs = 1000) {
  const deadline = Date.now() + timeoutMs
  while (!predicate()) {
    if (Date.now() > deadline) {
      throw new Error('Timed out waiting for condition')
    }
    await new Promise((r) => setTimeout(r, 15))
  }
}

describe('parseRoomName', () => {
  test('extracts room name and strips query parameters', () => {
    assert.equal(parseRoomName('/room-abc'), 'room-abc')
    assert.equal(parseRoomName('/room-abc?token=123'), 'room-abc')
    assert.equal(parseRoomName('/'), 'default')
    assert.equal(parseRoomName(''), 'default')
    assert.equal(parseRoomName(undefined), 'default')
  })
})

describe('collab-server HTTP & WebSocket lifecycle', () => {
  test('GET /health returns 200 ok with CORS headers', async () => {
    const { baseUrl } = await startTestServer()
    const res = await fetch(`${baseUrl}/health`)
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('access-control-allow-origin'), '*')
    assert.deepEqual(await res.json(), { status: 'ok' })
  })

  test('OPTIONS returns 204 and unknown routes return 404', async () => {
    const { baseUrl } = await startTestServer()
    const optRes = await fetch(`${baseUrl}/health`, { method: 'OPTIONS' })
    assert.equal(optRes.status, 204)
    assert.equal(optRes.headers.get('access-control-allow-origin'), '*')

    const notFound = await fetch(`${baseUrl}/unknown`)
    assert.equal(notFound.status, 404)
    assert.deepEqual(await notFound.json(), { error: 'not found' })
  })

  test('registers room on WS connect, cancels cleanup on reconnect, and evicts after idle timeout', async () => {
    const { wsUrl, docs, cleanupTimers } = await startTestServer({ cleanupDelayMs: 80 })
    const room = 'test-room-evict'

    const ws1 = await connectWs(`${wsUrl}/${room}?client=1`)
    await waitFor(() => docs.has(room))
    assert.equal(docs.has(room), true)

    // Disconnecting the sole client schedules cleanup
    await closeWs(ws1)
    await waitFor(() => cleanupTimers.has(room))
    assert.equal(cleanupTimers.has(room), true)

    // Reconnecting cancels the scheduled cleanup
    const ws2 = await connectWs(`${wsUrl}/${room}?client=2`)
    await waitFor(() => !cleanupTimers.has(room))
    assert.equal(cleanupTimers.has(room), false)
    assert.equal(docs.has(room), true)

    // Closing again allows the cleanup timer to evict and destroy the doc
    await closeWs(ws2)
    await waitFor(() => !docs.has(room), 1000)
    assert.equal(docs.has(room), false)
    assert.equal(cleanupTimers.has(room), false)
  })
})
