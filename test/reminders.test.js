import request from 'supertest'
import app from '../src/app.js'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { connectDatabase, getDatabase, closeDatabase } from '../src/config/database.js'

describe('STUD-22 - Reminder the day before', () => {
  let sessionIds = []

  beforeAll(async () => {
    await connectDatabase()
    const db = getDatabase()
    // A tutor and test sessions far in the future (so they don't mix with other tests)
    const tutor = await db.collection('users').insertOne({ name: 'Tutor22', email: 'stud22-test-tutor@example.com', passwordHash: 'x', createdAt: new Date() })
    const result = await db.collection('sessions').insertMany([
      { tutorId: tutor.insertedId, subject: 'Maths', date: '2099-03-10', time: '14:00', status: 'Active', createdAt: new Date() },
      { tutorId: tutor.insertedId, subject: 'Physics', date: '2099-03-10', time: '16:00', status: 'Cancelled', createdAt: new Date() },
      { tutorId: tutor.insertedId, subject: 'English', date: '2099-03-11', time: '10:00', status: 'Active', createdAt: new Date() }
    ])
    sessionIds = Object.values(result.insertedIds)
  })

  afterAll(async () => {
    const db = getDatabase()
    await db.collection('sessions').deleteMany({ _id: { $in: sessionIds } })
    await db.collection('users').deleteMany({ email: /^stud22-test-/ })
    await closeDatabase()
  })

  it('returns the active session of tomorrow with the tutor name', async () => {
    const res = await request(app).get('/api/reminders?today=2099-03-09')
    expect(res.status).toBe(200)
    expect(res.body.length).toBe(1)
    expect(res.body[0].message).toContain('Maths')
    expect(res.body[0].message).toContain('Tutor22')
  })

  it('does not remind a cancelled session', async () => {
    const res = await request(app).get('/api/reminders?today=2099-03-09')
    const messages = res.body.map(r => r.message).join(' ')
    expect(messages).not.toContain('Physics')
  })

  it('returns the session of the next day', async () => {
    const res = await request(app).get('/api/reminders?today=2099-03-10')
    expect(res.status).toBe(200)
    expect(res.body.length).toBe(1)
    expect(res.body[0].message).toContain('English')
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
