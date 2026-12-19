import express from 'express'
import request from 'supertest'
import mongoose from 'mongoose'
import { randomUUID } from 'node:crypto'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import User from '../src/models/User.js'
import Session from '../src/models/Session.js'
import remindersRouter from '../src/routes/auto/reminders.route.js'

// Small app with only the reminders route
const app = express()
app.use(remindersRouter)

const prefix = `stud22-test-${randomUUID()}-`
let tutor
let ids = {}

describe('Reminders (STUD-22, integration)', () => {
  beforeAll(async () => {
    const uri = process.env.MONGODB_URI
    // Protect the shared Atlas database
    if (!uri || !uri.endsWith('/studymatch_test')) {
      throw new Error('Tests must use studymatch_test')
    }
    await mongoose.connect(uri)

    tutor = await User.create({ name: 'Tutor22', email: `${prefix}tutor@example.com`, passwordHash: 'x' })
    // Test sessions far in the future, so they don't mix with other tests
    const base = { tutorId: tutor._id, place: 'Room L201', maxSeats: 5 }
    const [maths, physics, english] = await Session.create([
      { ...base, subject: 'Maths', date: '2099-03-10', time: '14:00', status: 'Active' },
      { ...base, subject: 'Physics', date: '2099-03-10', time: '16:00', status: 'Cancelled' },
      { ...base, subject: 'English', date: '2099-03-11', time: '10:00', status: 'Active' }
    ])
    ids = { maths: String(maths._id), physics: String(physics._id), english: String(english._id) }
  }, 30000)

  afterAll(async () => {
    await Session.deleteMany({ tutorId: tutor._id })
    await User.deleteMany({ email: { $regex: `^${prefix}` } })
    await mongoose.disconnect()
  })

  it('reminds the active session of tomorrow, with the tutor name', async () => {
    const res = await request(app).get('/api/reminders?today=2099-03-09')
    expect(res.status).toBe(200)
    expect(res.body.length).toBe(1)
    expect(res.body[0].sessionId).toBe(ids.maths)
    expect(res.body[0].message).toContain('Tutor22')
  })

  it('does not remind a cancelled session', async () => {
    const res = await request(app).get('/api/reminders?today=2099-03-09')
    expect(res.body.map((r) => r.sessionId)).not.toContain(ids.physics)
  })

  it('reminds the session of the next day', async () => {
    const res = await request(app).get('/api/reminders?today=2099-03-10')
    expect(res.status).toBe(200)
    expect(res.body.map((r) => r.sessionId)).toEqual([ids.english])
  })

  it('returns an empty list when nothing is tomorrow', async () => {
    const res = await request(app).get('/api/reminders?today=2099-12-20')
    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('uses the real date when no date is given', async () => {
    const res = await request(app).get('/api/reminders')
    expect(res.status).toBe(200)
    expect(Array.isArray(res.body)).toBe(true)
  })

  it('refuses an invalid date', async () => {
    const res = await request(app).get('/api/reminders?today=hello')
    expect(res.status).toBe(400)
  })
})
