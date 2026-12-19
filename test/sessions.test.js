import request from 'supertest'
import jwt from 'jsonwebtoken'
import app from '../src/app.js'
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { connectDatabase, closeDatabase } from '../src/config/database.js'
import User from '../src/models/User.js'
import Session from '../src/models/Session.js'
import Registration from '../src/models/Registration.js'

// The test database is shared with other test files: only our own data (@stud12-test.fr)
const EMAIL = /@stud12-test\.fr$/
const bearer = (id) => `Bearer ${jwt.sign({}, process.env.JWT_SECRET, { algorithm: 'HS256', subject: String(id), expiresIn: '1h' })}`
let tutor, otherTutor, student, session

async function cleanUp () {
  const ids = await User.find({ email: EMAIL }).distinct('_id')
  const sessionIds = await Session.find({ tutorId: { $in: ids } }).distinct('_id')
  await Registration.deleteMany({ sessionId: { $in: sessionIds } })
  await Session.deleteMany({ _id: { $in: sessionIds } })
  await User.deleteMany({ _id: { $in: ids } })
}

describe('STUD-12 + Lab 6 - Read, edit and cancel a session', () => {
  beforeAll(async () => {
    if (!process.env.MONGODB_URI?.endsWith('/studymatch_test')) {
      throw new Error('Tests must use studymatch_test')
    }
    await connectDatabase()
    await cleanUp()
    const users = await User.insertMany([
      { name: 'Tutor12', email: 'tutor@stud12-test.fr', passwordHash: 'x' },
      { name: 'Other12', email: 'other@stud12-test.fr', passwordHash: 'x' },
      { name: 'Student12', email: 'student@stud12-test.fr', passwordHash: 'x' }
    ])
    ;[tutor, otherTutor, student] = users.map((u) => u._id)
  }, 30000)

  beforeEach(async () => {
    await Session.deleteMany({ tutorId: tutor })
    session = (await Session.create({
      tutorId: tutor, subject: 'Maths', date: '2099-06-10', time: '14:00', endTime: '16:00', place: 'Room A1', maxSeats: 5
    }))._id
  })

  afterAll(async () => {
    await cleanUp()
    await closeDatabase()
  })

  it('returns one session without its place (private until booking)', async () => {
    const res = await request(app).get(`/api/sessions/${session}`)
    expect(res.status).toBe(200)
    expect(res.body.subject).toBe('Maths')
    expect(res.body.tutor.name).toBe('Tutor12')
    expect(res.body).not.toHaveProperty('place')
  })

  it('returns 404 for an unknown session and 400 for an invalid id', async () => {
    expect((await request(app).get('/api/sessions/64b000000000000000000000')).status).toBe(404)
    expect((await request(app).get('/api/sessions/abc')).status).toBe(400)
  })

  it('allows the tutor to edit their session', async () => {
    const res = await request(app).patch(`/api/sessions/${session}`).set('Authorization', bearer(tutor))
      .send({ subject: 'Physics', maxSeats: 8 })
    expect(res.status).toBe(200)
    expect(res.body.session.subject).toBe('Physics')
    expect(res.body.session.maxSeats).toBe(8)
  })

  it('also accepts PUT to edit (Lab 6 CRUD)', async () => {
    const res = await request(app).put(`/api/sessions/${session}`).set('Authorization', bearer(tutor))
      .send({ time: '15:00', endTime: '17:00' })
    expect(res.status).toBe(200)
    expect(res.body.session.time).toBe('15:00')
  })

  it('prevents another tutor from editing the session', async () => {
    const res = await request(app).patch(`/api/sessions/${session}`).set('Authorization', bearer(otherTutor))
      .send({ subject: 'Physics' })
    expect(res.status).toBe(403)
  })

  it('rejects maximum seats below registered students', async () => {
    await Registration.create({ sessionId: session, studentId: student })
    await Registration.create({ sessionId: session, studentId: otherTutor })
    const res = await request(app).patch(`/api/sessions/${session}`).set('Authorization', bearer(tutor))
      .send({ maxSeats: 1 })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Maximum seats cannot be lower than registered students')
  })

  it('rejects an empty update', async () => {
    const res = await request(app).patch(`/api/sessions/${session}`).set('Authorization', bearer(tutor)).send({})
    expect(res.status).toBe(400)
  })

  it('allows the tutor to cancel their session, and cancels its registrations', async () => {
    await Registration.create({ sessionId: session, studentId: student })
    const res = await request(app).patch(`/api/sessions/${session}/cancel`).set('Authorization', bearer(tutor))
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('Cancelled')

    const saved = await Session.findById(session).lean()
    expect(saved.status).toBe('Cancelled')
    const registration = await Registration.findOne({ sessionId: session, studentId: student }).lean()
    expect(registration.status).toBe('CancelledByTutor')
  })

  it('also cancels with DELETE (the session is kept, status Cancelled)', async () => {
    const res = await request(app).delete(`/api/sessions/${session}`).set('Authorization', bearer(tutor))
    expect(res.status).toBe(200)
    expect(await Session.exists({ _id: session })).toBeTruthy()
  })

  it('prevents another tutor from cancelling the session', async () => {
    const res = await request(app).patch(`/api/sessions/${session}/cancel`).set('Authorization', bearer(otherTutor))
    expect(res.status).toBe(403)
  })

  it('prevents editing or cancelling a cancelled session', async () => {
    await request(app).patch(`/api/sessions/${session}/cancel`).set('Authorization', bearer(tutor))
    const edit = await request(app).patch(`/api/sessions/${session}`).set('Authorization', bearer(tutor)).send({ subject: 'X' })
    const cancelAgain = await request(app).patch(`/api/sessions/${session}/cancel`).set('Authorization', bearer(tutor))
    expect(edit.status).toBe(409)
    expect(cancelAgain.status).toBe(409)
  })

  it('rejects requests without authentication', async () => {
    const res = await request(app).patch(`/api/sessions/${session}`).send({ subject: 'X' })
    expect(res.status).toBe(401)
  })
})
