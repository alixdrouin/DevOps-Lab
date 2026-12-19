import express from 'express'
import request from 'supertest'
import mongoose from 'mongoose'
import { randomUUID } from 'node:crypto'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import User from '../src/models/User.js'
import Session from '../src/models/Session.js'
import cancellationsRouter from '../src/routes/auto/cancellations.route.js'

// Small app with only the alerts route
const app = express()
app.use(cancellationsRouter)

const prefix = `stud23-test-${randomUUID()}-`
let tutor
let ids = {}

describe('Cancellation alerts (STUD-23, integration)', () => {
  beforeAll(async () => {
    const uri = process.env.MONGODB_URI
    // Protect the shared Atlas database
    if (!uri || !uri.endsWith('/studymatch_test')) {
      throw new Error('Tests must use studymatch_test')
    }
    await mongoose.connect(uri)

    tutor = await User.create({ name: 'Tutor23', email: `${prefix}tutor@example.com`, passwordHash: 'x' })
    // Test sessions far in the future, so they don't mix with other tests
    const base = { tutorId: tutor._id, place: 'Room L201', maxSeats: 5 }
    const [maths, physics, english] = await Session.create([
      { ...base, subject: 'Maths', date: '2099-04-10', time: '14:00', status: 'Active' },
      { ...base, subject: 'Physics', date: '2099-04-10', time: '16:00', status: 'Cancelled' },
      { ...base, subject: 'English', date: '2099-04-11', time: '10:00', status: 'Active' }
    ])
    ids = { maths: String(maths._id), physics: String(physics._id), english: String(english._id) }
  }, 30000)

  afterAll(async () => {
    await Session.deleteMany({ tutorId: tutor._id })
    await User.deleteMany({ email: { $regex: `^${prefix}` } })
    await mongoose.disconnect()
  })

  it('alerts for a cancelled session, with the tutor name', async () => {
    const res = await request(app).get('/api/cancellation-alerts')
    expect(res.status).toBe(200)
    const alert = res.body.find((a) => a.sessionId === ids.physics)
    expect(alert.message).toContain('Physics')
    expect(alert.message).toContain('Tutor23')
    expect(alert.message).toContain('cancelled')
  })

  it('does not alert for an active session', async () => {
    const res = await request(app).get('/api/cancellation-alerts')
    const alertIds = res.body.map((a) => a.sessionId)
    expect(alertIds).not.toContain(ids.maths)
    expect(alertIds).not.toContain(ids.english)
  })
})
