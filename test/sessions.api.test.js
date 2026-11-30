import request from 'supertest'
import mongoose from 'mongoose'
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import app from '../src/app.js'
import Student from '../src/models/student.js'
import StudySession from '../src/models/StudySession.js'
import Registration from '../src/models/Registration.js'
import { getTestEmails, clearTestEmails } from '../src/services/email.service.js'

const inDays = (n) => new Date(Date.now() + n * 24 * 3600 * 1000)

let tutor, alice, bob, stranger
let calculus, statistics, past, cancelled

async function seed () {
  await Promise.all([Registration.deleteMany({}), StudySession.deleteMany({}), Student.deleteMany({})])
  ;[tutor, alice, bob, stranger] = await Student.insertMany([
    { name: 'Tutor', email: 'tutor@t.fr', password: 'x', year: 4, major: 'Data', bio: 'I love maths', subjects: ['Calculus', 'Statistics'] },
    { name: 'Alice', email: 'alice@t.fr', password: 'x', year: 3, major: 'Data' },
    { name: 'Bob', email: 'bob@t.fr', password: 'x', year: 2, major: 'Finance' },
    { name: 'Stranger', email: 'stranger@t.fr', password: 'x', year: 1, major: 'Civil' }
  ])
  ;[calculus, statistics, past, cancelled] = await StudySession.create([
    { tutor: tutor._id, subject: 'Calculus', date: inDays(7), startTime: '14:00', endTime: '16:00', capacity: 5, meetingDetail: 'Room B204' },
    { tutor: tutor._id, subject: 'Statistics', date: inDays(3), startTime: '10:00', endTime: '12:00', capacity: 1, meetingDetail: 'https://meet.example.com/x' },
    { tutor: tutor._id, subject: 'Algebra', date: inDays(-3), startTime: '09:00', endTime: '10:00', capacity: 5 },
    { tutor: tutor._id, subject: 'Chemistry', date: inDays(5), startTime: '15:00', endTime: '16:00', capacity: 5, status: 'Cancelled' }
  ])
  await Registration.insertMany([
    { session: calculus._id, student: alice._id },
    { session: statistics._id, student: alice._id } // Statistics is now full (1/1)
  ])
}

beforeAll(async () => {
  if (!process.env.MONGODB_URI?.endsWith('/studymatch_test')) {
    throw new Error('Tests must use studymatch_test')
  }
  await mongoose.connect(process.env.MONGODB_URI)
  await Registration.syncIndexes()
})

afterAll(async () => {
  await Promise.all([Registration.deleteMany({}), StudySession.deleteMany({}), Student.deleteMany({})])
  await mongoose.disconnect()
})

beforeEach(async () => {
  clearTestEmails()
  await seed()
})

describe('See upcoming sessions - GET /api/sessions (FR-10, FR-11, FR-12)', () => {
  it('lists upcoming sessions sorted by date, without past and cancelled ones', async () => {
    const res = await request(app).get('/api/sessions')
    expect(res.status).toBe(200)
    expect(res.body.sessions.map((s) => s.subject)).toEqual(['Statistics', 'Calculus'])
    expect(res.body.count).toBe(2)
  })

  it('shows subject, date, time, tutor and remaining seats, and marks full sessions', async () => {
    const res = await request(app).get('/api/sessions')
    const [stats, calc] = res.body.sessions
    expect(calc).toMatchObject({
      subject: 'Calculus',
      startTime: '14:00',
      endTime: '16:00',
      tutor: { name: 'Tutor' },
      capacity: 5,
      seatsTaken: 1,
      remainingSeats: 4,
      isFull: false
    })
    expect(calc.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(stats).toMatchObject({ remainingSeats: 0, isFull: true })
  })

  it('never exposes the meeting detail or tutor email publicly', async () => {
    const res = await request(app).get('/api/sessions')
    const json = JSON.stringify(res.body)
    expect(json).not.toContain('Room B204')
    expect(json).not.toContain('tutor@t.fr')
  })
})

describe('Register + confirmation email - POST /api/sessions/:id/register (FR-14, FR-16)', () => {
  it('registers the student and sends an email with subject, date, time, place, tutor and cancel link', async () => {
    const res = await request(app).post(`/api/sessions/${calculus._id}/register`).set('x-user-id', String(bob._id))
    expect(res.status).toBe(201)
    expect(res.body.seats).toEqual({ taken: 2, max: 5, remaining: 3 })
    expect(res.body.confirmationEmail).toBe('test')

    const emails = getTestEmails()
    expect(emails).toHaveLength(1)
    expect(emails[0].to).toBe('bob@t.fr')
    expect(emails[0].text).toContain('Subject: Calculus')
    expect(emails[0].text).toMatch(/Date: \d{4}-\d{2}-\d{2}/)
    expect(emails[0].text).toContain('Time: 14:00 - 16:00')
    expect(emails[0].text).toContain('Place or link: Room B204')
    expect(emails[0].text).toContain('Tutor: Tutor')
    expect(emails[0].text).toContain('/api/registrations/cancel/')
    expect(emails[0].cancelLink).toBe(res.body.cancelLink)
  })

  it('returns 401 when not logged in', async () => {
    const res = await request(app).post(`/api/sessions/${calculus._id}/register`)
    expect(res.status).toBe(401)
  })

  it('refuses a duplicate registration (409)', async () => {
    const res = await request(app).post(`/api/sessions/${calculus._id}/register`).set('x-user-id', String(alice._id))
    expect(res.status).toBe(409)
    expect(getTestEmails()).toHaveLength(0)
  })

  it('refuses a full session (409)', async () => {
    const res = await request(app).post(`/api/sessions/${statistics._id}/register`).set('x-user-id', String(bob._id))
    expect(res.status).toBe(409)
    expect(res.body.message).toMatch(/full/)
  })

  it('refuses the tutor own session (403), past (409) and cancelled (409) sessions', async () => {
    const own = await request(app).post(`/api/sessions/${calculus._id}/register`).set('x-user-id', String(tutor._id))
    const old = await request(app).post(`/api/sessions/${past._id}/register`).set('x-user-id', String(bob._id))
    const off = await request(app).post(`/api/sessions/${cancelled._id}/register`).set('x-user-id', String(bob._id))
    expect([own.status, old.status, off.status]).toEqual([403, 409, 409])
  })

  it('returns 400 for an invalid id and 404 for an unknown session', async () => {
    const bad = await request(app).post('/api/sessions/abc/register').set('x-user-id', String(bob._id))
    const unknown = await request(app).post(`/api/sessions/${new mongoose.Types.ObjectId()}/register`).set('x-user-id', String(bob._id))
    expect([bad.status, unknown.status]).toEqual([400, 404])
  })
})

describe('Cancel my registration - DELETE /api/sessions/:id/register (FR-17)', () => {
  it('cancels the registration, frees the seat and removes it from "My registrations"', async () => {
    const before = await request(app).get('/api/me/registrations').set('x-user-id', String(alice._id))
    expect(before.body.registrations.map((r) => r.session.subject)).toEqual(['Statistics', 'Calculus'])

    const res = await request(app).delete(`/api/sessions/${statistics._id}/register`).set('x-user-id', String(alice._id))
    expect(res.status).toBe(200)
    expect(res.body.seats).toEqual({ taken: 0, max: 1, remaining: 1 })

    const after = await request(app).get('/api/me/registrations').set('x-user-id', String(alice._id))
    expect(after.body.registrations.map((r) => r.session.subject)).toEqual(['Calculus'])

    // The freed seat can be taken by another student
    const bobJoins = await request(app).post(`/api/sessions/${statistics._id}/register`).set('x-user-id', String(bob._id))
    expect(bobJoins.status).toBe(201)

    const reg = await Registration.findOne({ session: statistics._id, student: alice._id }).lean()
    expect(reg.status).toBe('CancelledByLearner')
  })

  it('returns 404 when the student has no active registration', async () => {
    const res = await request(app).delete(`/api/sessions/${calculus._id}/register`).set('x-user-id', String(stranger._id))
    expect(res.status).toBe(404)
  })

  it('returns 401 when not logged in', async () => {
    const res = await request(app).delete(`/api/sessions/${calculus._id}/register`)
    expect(res.status).toBe(401)
  })

  it('cannot cancel once the session has started (409)', async () => {
    await Registration.create({ session: past._id, student: bob._id })
    const res = await request(app).delete(`/api/sessions/${past._id}/register`).set('x-user-id', String(bob._id))
    expect(res.status).toBe(409)
  })

  it('cancels from the email link: GET shows a confirmation page, POST cancels', async () => {
    const reg = await request(app).post(`/api/sessions/${calculus._id}/register`).set('x-user-id', String(bob._id))
    const path = new URL(reg.body.cancelLink).pathname

    const page = await request(app).get(path)
    expect(page.status).toBe(200)
    expect(page.text).toContain('Cancel your registration?')

    const done = await request(app).post(path).set('Accept', 'application/json')
    expect(done.status).toBe(200)
    expect(done.body.seats.taken).toBe(1)

    const reused = await request(app).post(path).set('Accept', 'application/json')
    expect(reused.status).toBe(404)
  })

  it('rejects an invalid cancel link (404)', async () => {
    const res = await request(app).get('/api/registrations/cancel/not-a-token')
    expect(res.status).toBe(404)
  })
})

describe("View a tutor's profile - GET /api/tutors/:id", () => {
  it('shows name, year, major, bio, subjects and upcoming sessions only', async () => {
    const res = await request(app).get(`/api/tutors/${tutor._id}`)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      name: 'Tutor',
      year: 4,
      major: 'Data',
      bio: 'I love maths',
      subjects: ['Calculus', 'Statistics']
    })
    expect(res.body.upcomingSessions.map((s) => s.subject)).toEqual(['Statistics', 'Calculus'])
    expect(res.body).not.toHaveProperty('email')
    expect(res.body).not.toHaveProperty('password')
  })

  it('the tutor id is available on each session of the list (link from the name)', async () => {
    const list = await request(app).get('/api/sessions')
    expect(String(list.body.sessions[0].tutor.id)).toBe(String(tutor._id))
  })

  it('returns 404 for an unknown tutor and 400 for an invalid id', async () => {
    const unknown = await request(app).get(`/api/tutors/${new mongoose.Types.ObjectId()}`)
    const bad = await request(app).get('/api/tutors/abc')
    expect([unknown.status, bad.status]).toEqual([404, 400])
  })
})
