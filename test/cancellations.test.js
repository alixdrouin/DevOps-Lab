import request from 'supertest'
import app from '../src/app.js'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { connectDatabase, getDatabase, closeDatabase } from '../src/config/database.js'

describe('STUD-23 - Cancellation alert', () => {
  let cancelledId
  let activeId

  beforeAll(async () => {
    await connectDatabase()
    const db = getDatabase()
    const tutor = await db.collection('users').insertOne({ name: 'Tutor23', email: 'stud23-test-tutor@example.com', passwordHash: 'x', createdAt: new Date() })
    const cancelled = await db.collection('sessions').insertOne({ tutorId: tutor.insertedId, subject: 'Maths', date: '2099-04-01', time: '14:00', status: 'Cancelled', createdAt: new Date() })
    const active = await db.collection('sessions').insertOne({ tutorId: tutor.insertedId, subject: 'Physics', date: '2099-04-02', time: '10:00', status: 'Active', createdAt: new Date() })
    cancelledId = cancelled.insertedId.toString()
    activeId = active.insertedId.toString()
  })

  afterAll(async () => {
    const db = getDatabase()
    await db.collection('sessions').deleteMany({ date: { $in: ['2099-04-01', '2099-04-02'] } })
    await db.collection('users').deleteMany({ email: /^stud23-test-/ })
    await closeDatabase()
  })

  it('returns an alert for a cancelled session', async () => {
    const res = await request(app).get('/api/cancellation-alerts')
    expect(res.status).toBe(200)
    const ids = res.body.map(a => a.sessionId)
    expect(ids).toContain(cancelledId)
  })

  it('does not alert for an active session', async () => {
    const res = await request(app).get('/api/cancellation-alerts')
    const ids = res.body.map(a => a.sessionId)
    expect(ids).not.toContain(activeId)
  })

  it('writes a clear message with the tutor name', async () => {
    const res = await request(app).get('/api/cancellation-alerts')
    const alert = res.body.find(a => a.sessionId === cancelledId)
    expect(alert.message).toContain('Maths')
    expect(alert.message).toContain('Tutor23')
    expect(alert.message).toContain('cancelled')
  })
})
