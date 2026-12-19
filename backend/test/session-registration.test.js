import request from 'supertest'
import jwt from 'jsonwebtoken'
import app from '../src/app.js'
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { connectDatabase, closeDatabase } from '../src/config/database.js'
import User from '../src/models/User.js'
import Session from '../src/models/Session.js'
import Registration from '../src/models/Registration.js'
import { todayString } from '../src/utils/sessionTime.js'

// The test database is shared with other test files: only our own data (@stud14-test.fr)
const EMAIL = /@stud14-test\.fr$/
const bearer = (id) => `Bearer ${jwt.sign({}, process.env.JWT_SECRET, { algorithm: 'HS256', subject: String(id), expiresIn: '1h' })}`
const inDays = (n) => todayString(new Date(Date.now() + n * 24 * 3600 * 1000))
let tutor, alice, bob

async function cleanUp () {
  const ids = await User.find({ email: EMAIL }).distinct('_id')
  const sessionIds = await Session.find({ tutorId: { $in: ids } }).distinct('_id')
  await Registration.deleteMany({ $or: [{ sessionId: { $in: sessionIds } }, { studentId: { $in: ids } }] })
  await Session.deleteMany({ _id: { $in: sessionIds } })
  await User.deleteMany({ _id: { $in: ids } })
}

const newSession = (extra = {}) => Session.create({
  tutorId: tutor, subject: 'Maths', date: inDays(5), time: '14:00', place: 'Room C3', maxSeats: 2, ...extra
}).then((s) => s._id)

describe('STUD-14 + STUD-19 - Register for a session and see my registrations', () => {
  beforeAll(async () => {
    if (!process.env.MONGODB_URI?.endsWith('/studymatch_test')) {
      throw new Error('Tests must use studymatch_test')
    }
    await connectDatabase()
    await cleanUp()
    await Registration.init() // unique index: one Confirmed registration per student and session
    const users = await User.insertMany([
      { name: 'Tutor14', email: 'tutor@stud14-test.fr', passwordHash: 'x' },
      { name: 'Alice14', email: 'alice@stud14-test.fr', passwordHash: 'x' },
      { name: 'Bob14', email: 'bob@stud14-test.fr', passwordHash: 'x' }
    ])
    ;[tutor, alice, bob] = users.map((u) => u._id)
  }, 30000)

  beforeEach(async () => {
    const sessionIds = await Session.find({ tutorId: tutor }).distinct('_id')
    await Registration.deleteMany({ sessionId: { $in: sessionIds } })
    await Session.deleteMany({ tutorId: tutor })
  })

  afterAll(async () => {
    await cleanUp()
    await closeDatabase()
  })

  // STUD-14
  it('registers a student for a session', async () => {
    const session = await newSession()
    const res = await request(app).post(`/api/sessions/${session}/register`).set('Authorization', bearer(alice))
    expect(res.status).toBe(201)
    expect(res.body.message).toBe('You are registered for this session')
    expect(res.body.seats.taken).toBe(1)
    expect(await Registration.countDocuments({ sessionId: session, studentId: alice, status: 'Confirmed' })).toBe(1)
  })

  it('refuses a second registration of the same student', async () => {
    const session = await newSession()
    await request(app).post(`/api/sessions/${session}/register`).set('Authorization', bearer(alice))
    const res = await request(app).post(`/api/sessions/${session}/register`).set('Authorization', bearer(alice))
    expect(res.status).toBe(409)
  })

  it('refuses a registration when the session is full', async () => {
    const session = await newSession({ maxSeats: 1 })
    await request(app).post(`/api/sessions/${session}/register`).set('Authorization', bearer(alice))
    const res = await request(app).post(`/api/sessions/${session}/register`).set('Authorization', bearer(bob))
    expect(res.status).toBe(409)
    expect(res.body.error).toBe('This session is full')
  })

  it('refuses a cancelled session', async () => {
    const session = await newSession({ status: 'Cancelled' })
    const res = await request(app).post(`/api/sessions/${session}/register`).set('Authorization', bearer(alice))
    expect(res.status).toBe(409)
  })

  it('refuses the tutor on their own session', async () => {
    const session = await newSession()
    const res = await request(app).post(`/api/sessions/${session}/register`).set('Authorization', bearer(tutor))
    expect(res.status).toBe(403)
  })

  it('refuses without login, and with an unknown session', async () => {
    const session = await newSession()
    expect((await request(app).post(`/api/sessions/${session}/register`)).status).toBe(401)
    const unknown = await request(app).post('/api/sessions/64b000000000000000000000/register').set('Authorization', bearer(alice))
    expect(unknown.status).toBe(404)
  })

  // STUD-19
  it('lists my upcoming and past registrations, with the place and the tutor name', async () => {
    const future = await newSession({ subject: 'Physics', place: 'Room P1' })
    const past = await newSession({ subject: 'History', date: inDays(-5) })
    await Registration.create({ sessionId: future, studentId: alice })
    await Registration.create({ sessionId: past, studentId: alice, status: 'Completed' })

    const res = await request(app).get('/api/my/registrations').set('Authorization', bearer(alice))
    expect(res.status).toBe(200)
    expect(res.body.upcoming.map((s) => s.subject)).toEqual(['Physics'])
    expect(res.body.upcoming[0].place).toBe('Room P1')
    expect(res.body.upcoming[0].tutorName).toBe('Tutor14')
    expect(res.body.past.map((s) => s.subject)).toEqual(['History'])
  })

  it('does not list a registration I cancelled', async () => {
    const session = await newSession()
    await Registration.create({ sessionId: session, studentId: bob, status: 'CancelledByLearner' })
    const res = await request(app).get('/api/my/registrations').set('Authorization', bearer(bob))
    expect(res.body.upcoming).toEqual([])
    expect(res.body.past).toEqual([])
  })

  it('needs to be logged in to see my registrations', async () => {
    const res = await request(app).get('/api/my/registrations')
    expect(res.status).toBe(401)
  })
})
