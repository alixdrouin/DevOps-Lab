import {
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import express from 'express'
import sessionsRouter from '../src/routes/auto/sessions.route.js'
import StudySession from '../src/models/StudySession.js'
import {
  connectDatabase,
  getDatabase,
  closeDatabase
} from '../src/config/database.js'

const app = express()

app.use(express.json())
app.use(sessionsRouter)

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error)
  }

  return res.status(500).json({
    error: error.message
  })
})

vi.setConfig({
  testTimeout: 30000,
  hookTimeout: 30000
})

describe('STUD-12 - MongoDB session management', () => {
  let registrations
  let sessionId

  const tutorId = new mongoose.Types.ObjectId()
  const otherTutorId = new mongoose.Types.ObjectId()

  function authToken (userId) {
    return jwt.sign(
      {},
      process.env.JWT_SECRET,
      {
        algorithm: 'HS256',
        subject: String(userId),
        expiresIn: '1h'
      }
    )
  }

  function edit (data, userId = tutorId, id = sessionId) {
    return request(app)
      .patch(`/api/sessions/${id}`)
      .set('Authorization', `Bearer ${authToken(userId)}`)
      .send(data)
  }

  function cancel (userId = tutorId, id = sessionId) {
    return request(app)
      .patch(`/api/sessions/${id}/cancel`)
      .set('Authorization', `Bearer ${authToken(userId)}`)
  }

  function futureDate (days = 7) {
    const date = new Date()
    date.setDate(date.getDate() + days)
    return date.toISOString().slice(0, 10)
  }

  beforeAll(async () => {
    const uri = process.env.MONGODB_URI

    if (!uri || !uri.endsWith('/studymatch_test')) {
      throw new Error('Tests must use studymatch_test')
    }

    await connectDatabase()
    await mongoose.connect(uri)

    registrations = getDatabase().collection('registrations')
  })

  beforeEach(async () => {
    sessionId = new mongoose.Types.ObjectId()

    await StudySession.create({
      _id: sessionId,
      tutorId,
      subject: 'Mathematics',
      date: futureDate(),
      time: '14:00',
      place: 'Room A',
      maxSeats: 5,
      status: 'Active'
    })
  })

  afterEach(async () => {
    if (sessionId) {
      await registrations.deleteMany({ sessionId })
      await StudySession.deleteOne({ _id: sessionId })
    }
  })

  afterAll(async () => {
    await mongoose.disconnect()
    await closeDatabase()
  })

  it('allows the tutor to edit their session', async () => {
    const response = await edit({
      subject: 'Physics',
      place: 'Room B'
    })

    expect(response.status).toBe(200)
    expect(response.body.session.subject).toBe('Physics')
    expect(response.body.session.place).toBe('Room B')
  })

  it('persists session updates in MongoDB', async () => {
    const response = await edit({
      subject: 'Computer Science',
      maxSeats: 10
    })

    expect(response.status).toBe(200)

    const saved = await StudySession.findById(sessionId).lean()

    expect(saved.subject).toBe('Computer Science')
    expect(saved.maxSeats).toBe(10)
  })

  it('supports partial updates', async () => {
    const response = await edit({ subject: 'Physics' })

    expect(response.status).toBe(200)
    expect(response.body.session.place).toBe('Room A')
    expect(response.body.session.maxSeats).toBe(5)
  })

  it('updates the modification timestamp', async () => {
    const before = await StudySession.findById(sessionId).lean()

    const response = await edit({ subject: 'Physics' })

    expect(response.status).toBe(200)

    const after = await StudySession.findById(sessionId).lean()

    expect(after.updatedAt.getTime())
      .toBeGreaterThan(before.updatedAt.getTime())
  })

  it('prevents another tutor from editing', async () => {
    const response = await edit({
      subject: 'Physics'
    }, otherTutorId)

    expect(response.status).toBe(403)
  })

  it('rejects an invalid session ID', async () => {
    const response = await edit({
      subject: 'Physics'
    }, tutorId, 'invalid-id')

    expect(response.status).toBe(400)
  })

  it('returns 404 for a nonexistent session', async () => {
    const response = await edit({
      subject: 'Physics'
    }, tutorId, new mongoose.Types.ObjectId())

    expect(response.status).toBe(404)
  })

  it('rejects an empty update', async () => {
    const response = await edit({})

    expect(response.status).toBe(400)
  })

  it.each([
    { subject: '' },
    { date: '2027-02-30' },
    { time: '25:00' },
    { place: '' },
    { maxSeats: 0 },
    { maxSeats: 2.5 }
  ])('rejects invalid update %j', async (data) => {
    const response = await edit(data)

    expect(response.status).toBe(400)
  })

  it('allows rescheduling to a future date', async () => {
    const date = futureDate(14)

    const response = await edit({
      date,
      time: '16:00'
    })

    expect(response.status).toBe(200)
    expect(response.body.session.date).toBe(date)
    expect(response.body.session.time).toBe('16:00')
  })

  it('rejects rescheduling to a past date', async () => {
    const response = await edit({
      date: '2000-01-01'
    })

    expect(response.status).toBe(400)
  })

  it('prevents modification of protected fields', async () => {
    const response = await edit({
      subject: 'Physics',
      tutorId: String(otherTutorId),
      status: 'Cancelled'
    })

    expect(response.status).toBe(200)

    const saved = await StudySession.findById(sessionId).lean()

    expect(String(saved.tutorId)).toBe(String(tutorId))
    expect(saved.status).toBe('Active')
  })

  it('rejects capacity below confirmed registrations', async () => {
    await registrations.insertMany(
      Array.from({ length: 3 }, () => ({
        sessionId,
        studentId: new mongoose.Types.ObjectId(),
        status: 'Confirmed',
        registeredAt: new Date()
      }))
    )

    const response = await edit({ maxSeats: 2 })

    expect(response.status).toBe(400)
  })

  it('accepts capacity equal to confirmed registrations', async () => {
    await registrations.insertMany(
      Array.from({ length: 3 }, () => ({
        sessionId,
        studentId: new mongoose.Types.ObjectId(),
        status: 'Confirmed',
        registeredAt: new Date()
      }))
    )

    const response = await edit({ maxSeats: 3 })

    expect(response.status).toBe(200)
    expect(response.body.session.maxSeats).toBe(3)
  })

  it('does not count cancelled registrations', async () => {
    await registrations.insertMany([
      {
        sessionId,
        studentId: new mongoose.Types.ObjectId(),
        status: 'Confirmed'
      },
      {
        sessionId,
        studentId: new mongoose.Types.ObjectId(),
        status: 'CancelledByLearner'
      }
    ])

    const response = await edit({ maxSeats: 1 })

    expect(response.status).toBe(200)
    expect(response.body.session.maxSeats).toBe(1)
  })

  it('allows the tutor to cancel their session', async () => {
    const response = await cancel()

    expect(response.status).toBe(200)
    expect(response.body.status).toBe('Cancelled')

    const saved = await StudySession.findById(sessionId).lean()

    expect(saved.status).toBe('Cancelled')
  })

  it('prevents another tutor from cancelling', async () => {
    const response = await cancel(otherTutorId)

    expect(response.status).toBe(403)
  })

  it('rejects repeated cancellation', async () => {
    await cancel()

    const response = await cancel()

    expect(response.status).toBe(409)
  })

  it('prevents editing a cancelled session', async () => {
    await cancel()

    const response = await edit({
      subject: 'Physics'
    })

    expect(response.status).toBe(409)
  })

  it('rejects cancellation with an invalid ID', async () => {
    const response = await cancel(tutorId, 'invalid-id')

    expect(response.status).toBe(400)
  })

  it('returns 404 when cancelling a nonexistent session', async () => {
    const response = await cancel(
      tutorId,
      new mongoose.Types.ObjectId()
    )

    expect(response.status).toBe(404)
  })

  it('rejects editing without authentication', async () => {
    const response = await request(app)
      .patch(`/api/sessions/${sessionId}`)
      .send({ subject: 'Physics' })

    expect(response.status).toBe(401)
  })

  it('rejects cancellation without authentication', async () => {
    const response = await request(app)
      .patch(`/api/sessions/${sessionId}/cancel`)

    expect(response.status).toBe(401)
  })

  it('allows only one successful concurrent cancellation', async () => {
    const responses = await Promise.all([
      cancel(),
      cancel()
    ])

    const statuses = responses.map(r => r.status).sort()

    expect(statuses).toEqual([200, 409])
  })
})
