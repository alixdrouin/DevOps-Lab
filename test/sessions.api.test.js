import request from 'supertest'
import jwt from 'jsonwebtoken'
import { ObjectId } from 'mongodb'
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import app from '../src/app.js'
import { connectDatabase, getDatabase, closeDatabase } from '../src/config/database.js'
import { todayString } from '../src/utils/sessionTime.js'
import { getTestEmails, clearTestEmails } from '../src/services/email.service.js'
import { notifyRegistrationConfirmed } from '../src/services/bookings.service.js'

// The test database is shared with the other test files (run in parallel):
// these tests only create, read and delete their own data (emails @kf-test.fr).
const EMAIL = /@kf-test\.fr$/
process.env.JWT_SECRET ||= 'local-test-secret'

const inDays = (n) => todayString(new Date(Date.now() + n * 24 * 3600 * 1000))
const bearer = (id) => `Bearer ${jwt.sign({}, process.env.JWT_SECRET, { algorithm: 'HS256', subject: String(id), expiresIn: '1h' })}`
const mine = (sessions) => sessions.filter((s) => String(s.tutor.id) === String(tutor))

let db, users, sessions, subjects, registrations
let tutor, alice, bob, stranger
let calculus, statistics, past

async function cleanUp () {
  const ids = (await users.find({ email: EMAIL }).toArray()).map((u) => u._id)
  const sessionIds = (await sessions.find({ tutorId: { $in: ids } }).toArray()).map((s) => s._id)
  await registrations.deleteMany({ $or: [{ sessionId: { $in: sessionIds } }, { studentId: { $in: ids } }] })
  await sessions.deleteMany({ _id: { $in: sessionIds } })
  await subjects.deleteMany({ userId: { $in: ids } })
  await users.deleteMany({ _id: { $in: ids } })
}

const confirm = (sessionId, studentId, status = 'Confirmed') =>
  registrations.insertOne({ sessionId, studentId, status, registeredAt: new Date(), updatedAt: new Date() })
    .then((r) => r.insertedId)

async function seed () {
  await cleanUp()
  const now = new Date()
  const u = (name, year, major, extra = {}) => ({ name, email: `${name.toLowerCase()}@kf-test.fr`, passwordHash: 'x', year, major, createdAt: now, ...extra })
  ;[tutor, alice, bob, stranger] = Object.values((await users.insertMany([
    u('Tutor', 4, 'Data', { bio: 'I love maths' }),
    u('Alice', 3, 'Data'),
    u('Bob', 2, 'Finance'),
    u('Stranger', 1, 'Civil')
  ])).insertedIds)

  await subjects.insertMany([
    { userId: tutor, name: 'Calculus', level: 'Advanced', createdAt: now },
    { userId: tutor, name: 'Statistics', level: 'Intermediate', createdAt: now }
  ])

  const s = (subject, date, time, endTime, maxSeats, extra = {}) =>
    ({ tutorId: tutor, subject, date, time, endTime, maxSeats, place: null, onlineLink: null, status: 'Active', createdAt: now, updatedAt: now, ...extra })
  ;[calculus, statistics, past] = Object.values((await sessions.insertMany([
    s('Calculus', inDays(7), '14:00', '16:00', 5, { place: 'Room B204' }),
    s('Statistics', inDays(3), '10:00', '12:00', 1, { onlineLink: 'https://meet.example.com/x' }),
    s('Algebra', inDays(-3), '09:00', '10:00', 5),
    s('Chemistry', inDays(5), '15:00', '16:00', 5, { status: 'Cancelled' })
  ])).insertedIds)

  await confirm(calculus, alice)
  await confirm(statistics, alice) // Statistics is now full (1/1)
}

beforeAll(async () => {
  await connectDatabase()
  db = getDatabase()
  users = db.collection('users')
  sessions = db.collection('sessions')
  subjects = db.collection('subjects')
  registrations = db.collection('registrations')
})

afterAll(async () => {
  await cleanUp()
  await closeDatabase()
})

beforeEach(async () => {
  clearTestEmails()
  await seed()
})

describe('STUD-13 See registered students - GET /api/sessions/:id/registrations', () => {
  it('the tutor sees the Confirmed students (name, year, major) and the seats taken / max', async () => {
    await confirm(calculus, bob)
    await confirm(calculus, stranger, 'CancelledByLearner')
    const res = await request(app).get(`/api/sessions/${calculus}/registrations`).set('Authorization', bearer(tutor))
    expect(res.status).toBe(200)
    expect(res.body.seats).toEqual({ taken: 2, max: 5 })
    expect(res.body.students.map((s) => s.name)).toEqual(['Alice', 'Bob'])
    expect(res.body.students[0]).toEqual({ id: String(alice), name: 'Alice', year: 3, major: 'Data' })
  })

  it('returns an empty list when nobody registered', async () => {
    await registrations.deleteMany({ sessionId: calculus })
    const res = await request(app).get(`/api/sessions/${calculus}/registrations`).set('Authorization', bearer(tutor))
    expect(res.body).toMatchObject({ seats: { taken: 0, max: 5 }, students: [] })
  })

  it('refuses another user (403), an anonymous user (401), an invalid id (400), an unknown session (404)', async () => {
    const other = await request(app).get(`/api/sessions/${calculus}/registrations`).set('Authorization', bearer(alice))
    const anonymous = await request(app).get(`/api/sessions/${calculus}/registrations`)
    const bad = await request(app).get('/api/sessions/abc/registrations').set('Authorization', bearer(tutor))
    const unknown = await request(app).get(`/api/sessions/${new ObjectId()}/registrations`).set('Authorization', bearer(tutor))
    expect([other.status, anonymous.status, bad.status, unknown.status]).toEqual([403, 401, 400, 404])
  })
})

describe('STUD-16 See upcoming sessions - GET /api/sessions (FR-10, FR-11, FR-12)', () => {
  it('lists upcoming sessions sorted by date, without past and cancelled ones', async () => {
    const res = await request(app).get('/api/sessions')
    expect(res.status).toBe(200)
    expect(mine(res.body.sessions).map((s) => s.subject)).toEqual(['Statistics', 'Calculus'])
  })

  it('shows subject, date, time, tutor and remaining seats, and marks full sessions', async () => {
    const res = await request(app).get('/api/sessions')
    const [stats, calc] = mine(res.body.sessions)
    expect(calc).toMatchObject({
      subject: 'Calculus',
      date: inDays(7),
      time: '14:00',
      endTime: '16:00',
      tutor: { id: String(tutor), name: 'Tutor' },
      maxSeats: 5,
      seatsTaken: 1,
      remainingSeats: 4,
      isFull: false
    })
    expect(stats).toMatchObject({ remainingSeats: 0, isFull: true })
  })

  it('never exposes the place, online link or tutor email publicly', async () => {
    const json = JSON.stringify((await request(app).get('/api/sessions')).body)
    expect(json).not.toContain('Room B204')
    expect(json).not.toContain('meet.example.com')
    expect(json).not.toContain('tutor@kf-test.fr')
  })
})

describe('STUD-21 Registration confirmation email - notifyRegistrationConfirmed()', () => {
  it('sends an email with subject, date, time, place or link, tutor name and cancel link', async () => {
    // Simulates the registration route (STUD-14): the registration is created directly in the database
    const registrationId = await confirm(calculus, bob)

    const { email, cancelLink } = await notifyRegistrationConfirmed(registrationId)
    expect(email).toBe('test')

    const emails = getTestEmails()
    expect(emails).toHaveLength(1)
    expect(emails[0].to).toBe('bob@kf-test.fr')
    for (const part of ['Subject: Calculus', `Date: ${inDays(7)}`, 'Time: 14:00 - 16:00', 'Place or link: Room B204', 'Tutor: Tutor', cancelLink]) {
      expect(emails[0].text).toContain(part)
    }
    expect(cancelLink).toMatch(/\/api\/registrations\/cancel\/[a-f0-9]{64}$/)
  })

  it('stores only a hash of the cancel token', async () => {
    const registrationId = await confirm(calculus, bob)
    const { cancelLink } = await notifyRegistrationConfirmed(String(registrationId))
    const stored = await registrations.findOne({ _id: registrationId })
    expect(stored.cancelTokenHash).toMatch(/^[a-f0-9]{64}$/)
    expect(stored.cancelTokenHash).not.toBe(cancelLink.split('/').pop())
  })

  it('rejects an unknown or cancelled registration (404) and an invalid id (400)', async () => {
    await expect(notifyRegistrationConfirmed(new ObjectId())).rejects.toMatchObject({ status: 404 })
    const gone = await confirm(calculus, bob, 'CancelledByLearner')
    await expect(notifyRegistrationConfirmed(gone)).rejects.toMatchObject({ status: 404 })
    await expect(notifyRegistrationConfirmed('abc')).rejects.toMatchObject({ status: 400 })
    expect(getTestEmails()).toHaveLength(0)
  })

  it('cancel link: GET shows a confirmation page, POST cancels, a reused link is refused', async () => {
    const registrationId = await confirm(calculus, bob)
    const { cancelLink } = await notifyRegistrationConfirmed(registrationId)
    const path = new URL(cancelLink).pathname

    const page = await request(app).get(path)
    expect(page.status).toBe(200)
    expect(page.text).toContain('Cancel your registration?')

    const done = await request(app).post(path).set('Accept', 'application/json')
    expect(done.status).toBe(200)
    expect(done.body.seats).toEqual({ taken: 1, max: 5, remaining: 4 })
    expect((await registrations.findOne({ _id: registrationId })).status).toBe('CancelledByLearner')

    const reused = await request(app).post(path).set('Accept', 'application/json')
    expect(reused.status).toBe(404)
  })

  it('rejects an invalid cancel link (404)', async () => {
    const res = await request(app).get('/api/registrations/cancel/not-a-token')
    expect(res.status).toBe(404)
  })
})

describe('STUD-15 Cancel my registration - DELETE /api/sessions/:id/register (FR-17)', () => {
  it('cancels the registration and frees the seat for other students', async () => {
    const res = await request(app).delete(`/api/sessions/${statistics}/register`).set('Authorization', bearer(alice))
    expect(res.status).toBe(200)
    expect(res.body.seats).toEqual({ taken: 0, max: 1, remaining: 1 })

    const reg = await registrations.findOne({ sessionId: statistics, studentId: alice })
    expect(reg.status).toBe('CancelledByLearner')

    // The session is no longer full in the public list
    const list = await request(app).get('/api/sessions')
    expect(mine(list.body.sessions).find((s) => s.subject === 'Statistics')).toMatchObject({ remainingSeats: 1, isFull: false })

    // The freed seat can be taken by another student (the unique index only counts Confirmed)
    await expect(confirm(statistics, bob)).resolves.toBeTruthy()
  })

  it('the cancelled registration is no longer a Confirmed one (what "My registrations" lists)', async () => {
    await request(app).delete(`/api/sessions/${calculus}/register`).set('Authorization', bearer(alice))
    const confirmed = await registrations.find({ studentId: alice, status: 'Confirmed' }).toArray()
    expect(confirmed.map((r) => String(r.sessionId))).toEqual([String(statistics)])
  })

  it('returns 404 when the student has no active registration', async () => {
    const res = await request(app).delete(`/api/sessions/${calculus}/register`).set('Authorization', bearer(stranger))
    expect(res.status).toBe(404)
  })

  it('returns 401 when not logged in, 400 for an invalid session id', async () => {
    const anonymous = await request(app).delete(`/api/sessions/${calculus}/register`)
    const bad = await request(app).delete('/api/sessions/abc/register').set('Authorization', bearer(alice))
    expect([anonymous.status, bad.status]).toEqual([401, 400])
  })

  it('cannot cancel once the session has started (409)', async () => {
    await confirm(past, bob)
    const res = await request(app).delete(`/api/sessions/${past}/register`).set('Authorization', bearer(bob))
    expect(res.status).toBe(409)
  })
})

describe("STUD-18 View a tutor's profile - GET /api/tutors/:id", () => {
  it('shows name, year, major, bio, strong subjects and upcoming sessions only', async () => {
    const res = await request(app).get(`/api/tutors/${tutor}`)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      name: 'Tutor',
      year: 4,
      major: 'Data',
      bio: 'I love maths',
      subjects: [{ name: 'Calculus', level: 'Advanced' }, { name: 'Statistics', level: 'Intermediate' }]
    })
    expect(res.body.upcomingSessions.map((s) => s.subject)).toEqual(['Statistics', 'Calculus'])
    expect(res.body).not.toHaveProperty('email')
    expect(res.body).not.toHaveProperty('passwordHash')
  })

  it('the tutor id is available on each session of the list (link from the name)', async () => {
    const list = await request(app).get('/api/sessions')
    expect(mine(list.body.sessions)[0].tutor.id).toBe(String(tutor))
  })

  it('returns 404 for an unknown tutor and 400 for an invalid id', async () => {
    const unknown = await request(app).get(`/api/tutors/${new ObjectId()}`)
    const bad = await request(app).get('/api/tutors/abc')
    expect([unknown.status, bad.status]).toEqual([404, 400])
  })
})
