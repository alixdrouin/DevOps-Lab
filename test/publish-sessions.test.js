import request from 'supertest'
import jwt from 'jsonwebtoken'
import app from '../src/app.js'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { connectDatabase, closeDatabase } from '../src/config/database.js'
import User from '../src/models/User.js'
import Session from '../src/models/Session.js'

// The test database is shared with other test files: only our own data (@stud11-test.fr)
const EMAIL = /@stud11-test\.fr$/
const bearer = (id) => `Bearer ${jwt.sign({}, process.env.JWT_SECRET, { algorithm: 'HS256', subject: String(id), expiresIn: '1h' })}`
let tutor

async function cleanUp () {
  const ids = await User.find({ email: EMAIL }).distinct('_id')
  await Session.deleteMany({ tutorId: { $in: ids } })
  await User.deleteMany({ _id: { $in: ids } })
}

const validSession = {
  subject: 'STUD11_TEST_MATH',
  date: '2099-12-10',
  time: '14:00',
  endTime: '16:00',
  place: 'Room B12',
  maxSeats: 5
}

describe('STUD-11 - Publish a study session', () => {
  beforeAll(async () => {
    // Safety: never run these tests on the main database
    if (!process.env.MONGODB_URI?.endsWith('/studymatch_test')) {
      throw new Error('Tests must use studymatch_test')
    }
    await connectDatabase()
    await cleanUp()
    tutor = (await User.create({ name: 'Tutor11', email: 'tutor@stud11-test.fr', passwordHash: 'x' }))._id
  }, 30000)

  afterAll(async () => {
    await cleanUp()
    await closeDatabase()
  })

  it('publishes a session for the logged-in tutor and saves it in MongoDB', async () => {
    const res = await request(app).post('/api/sessions').set('Authorization', bearer(tutor)).send(validSession)

    expect(res.status).toBe(201)
    expect(res.body.message).toBe('Study session published successfully')
    expect(res.body.session.tutorId).toBe(String(tutor))
    expect(res.body.session.status).toBe('Active')

    const saved = await Session.findById(res.body.session.id).lean()
    expect(saved.subject).toBe('STUD11_TEST_MATH')
    expect(String(saved.tutorId)).toBe(String(tutor))
  })

  it('shows a published session in the upcoming sessions list', async () => {
    const created = await request(app).post('/api/sessions').set('Authorization', bearer(tutor))
      .send({ ...validSession, date: '2099-12-11' })

    const res = await request(app).get('/api/sessions?date=2099-12-11')
    expect(res.status).toBe(200)
    expect(res.body.sessions.map((s) => String(s.id))).toContain(created.body.session.id)
  })

  it('refuses to publish without being logged in', async () => {
    const res = await request(app).post('/api/sessions').send(validSession)
    expect(res.status).toBe(401)
  })

  it('rejects a session with a missing subject', async () => {
    const res = await request(app).post('/api/sessions').set('Authorization', bearer(tutor))
      .send({ ...validSession, subject: '' })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Missing required fields')
  })

  it('rejects a session without a place or an online link', async () => {
    const res = await request(app).post('/api/sessions').set('Authorization', bearer(tutor))
      .send({ ...validSession, place: '' })
    expect(res.status).toBe(400)
  })

  it('rejects a session in the past', async () => {
    const res = await request(app).post('/api/sessions').set('Authorization', bearer(tutor))
      .send({ ...validSession, date: '2020-01-10' })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Session date and time must be in the future')
  })

  it('rejects an invalid calendar date', async () => {
    const res = await request(app).post('/api/sessions').set('Authorization', bearer(tutor))
      .send({ ...validSession, date: '2099-02-31' })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Invalid date or time format')
  })

  it('rejects a negative number of seats', async () => {
    const res = await request(app).post('/api/sessions').set('Authorization', bearer(tutor))
      .send({ ...validSession, maxSeats: -2 })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Maximum seats must be a positive integer')
  })
})
