/**
 * Express app configuration.
 * Responsibilities:
 *  - Base routes (/, /health)
 *  - Parse JSON request bodies
 *  - Auto-mount all routers
 *  - Global error handler
 */
import express from 'express'
import registrationsRouter from './routes/registrations.routes.js'
import sessionsRouter from './routes/sessions.routes.js'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { errorHandler } from './utils/errorHandler.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
// Allow Express to read JSON data sent by clients
app.use(express.json())
app.use('/api/sessions', registrationsRouter)
// STUD-15, 16, 18, 21: upcoming sessions, cancel registration, tutor profile, email cancel link
app.use(sessionsRouter)
// Simple root + health endpoints
app.get('/', (_req, res) => res.json({ ok: true, message: 'Hello from CI/CD demo' }))
app.get('/api', (_req, res) => res.json({ ok: true, message: 'Welcome to StudyMatch API' }))
app.get('/health', (_req, res) => res.status(200).send('OK'))
// Auto-mount all routers placed under src/routes/auto
const autoDir = path.join(__dirname, 'routes', 'auto')

if (fs.existsSync(autoDir)) {
  const files = fs.readdirSync(autoDir).filter(f => f.endsWith('.route.js'))

  for (const f of files) {
    const mod = await import(new URL('./routes/auto/' + f, import.meta.url).href)
    const router = mod.default || mod
    if (router) app.use('/', router)
  }
}

// Global error middleware
app.use(errorHandler)

export default app
