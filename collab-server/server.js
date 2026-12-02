import 'dotenv/config'
import http from 'node:http'
import { pathToFileURL } from 'node:url'
import { WebSocketServer } from 'ws'
import { setupWSConnection, docs } from 'y-websocket/bin/utils'

const DEFAULT_CLEANUP_DELAY_MS = 5 * 60 * 1000 // 5 minutes

export function parseRoomName(url) {
  return url?.slice(1)?.split('?')[0] || 'default'
}

export function createCollabServer({ cleanupDelayMs = DEFAULT_CLEANUP_DELAY_MS } = {}) {
  // Track pending room cleanup timers (room name -> timeout ID)
  const cleanupTimers = new Map()

  const server = http.createServer((req, res) => {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      res.end()
      return
    }

    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ status: 'ok' }))
      return
    }

    res.writeHead(404, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: 'not found' }))
  })

  const wss = new WebSocketServer({ server })

  wss.on('connection', (ws, req) => {
    // Parse room name from the URL path (e.g. /roomName)
    const roomName = parseRoomName(req.url)

    console.log(`[connect] room="${roomName}" clients=${wss.clients.size}`)

    // Cancel any pending cleanup for this room
    if (cleanupTimers.has(roomName)) {
      clearTimeout(cleanupTimers.get(roomName))
      cleanupTimers.delete(roomName)
      console.log(`[cleanup-cancelled] room="${roomName}"`)
    }

    // Delegate to y-websocket's connection handler
    setupWSConnection(ws, req, { docName: roomName })

    ws.on('close', () => {
      console.log(`[disconnect] room="${roomName}" clients=${wss.clients.size}`)

      // Check if any remaining clients are in this room
      const doc = docs.get(roomName)
      if (doc && doc.conns && doc.conns.size === 0) {
        console.log(`[cleanup-scheduled] room="${roomName}" (${cleanupDelayMs} ms timeout)`)
        const timer = setTimeout(() => {
          const currentDoc = docs.get(roomName)
          if (currentDoc && currentDoc.conns && currentDoc.conns.size === 0) {
            currentDoc.destroy()
            docs.delete(roomName)
            console.log(`[cleanup-done] room="${roomName}" doc destroyed`)
          }
          cleanupTimers.delete(roomName)
        }, cleanupDelayMs)
        cleanupTimers.set(roomName, timer)
      }
    })
  })

  server.on('upgrade', (_req, socket) => {
    socket.on('error', (err) => {
      console.error('[upgrade-error]', err.message)
    })
  })

  async function close() {
    for (const timer of cleanupTimers.values()) {
      clearTimeout(timer)
    }
    cleanupTimers.clear()
    for (const client of wss.clients) {
      client.terminate()
    }
    await new Promise((resolve) => wss.close(resolve))
    await new Promise((resolve) => server.close(resolve))
  }

  return { server, wss, cleanupTimers, docs, close }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const HOST = process.env.HOST || '0.0.0.0'
  const PORT = parseInt(process.env.PORT, 10) || 4444
  const { server } = createCollabServer()
  server.listen(PORT, HOST, () => {
    console.log(`[collab-server] listening on ${HOST}:${PORT}`)
  })
}
