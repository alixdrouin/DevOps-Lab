import request from 'supertest'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import app from '../src/app.js'
import { connectDatabase, getDatabase, closeDatabase } from '../src/config/database.js'
import { todayString } from '../src/utils/sessionTime.js'

// STUD-17 filters are now handled by the single GET /api/sessions route (STUD-16).
// The test database is shared: these tests only use their own tutor and subjects.
const inDays = (n) => todayString(new Date(Date.now() + n * 24 * 3600 * 1000))
const MATH = 'Stud17Math'
const PHYSICS = 'Stud17Physics'

describe('STUD-17 - Filter Sessions', () => {
  let tutorId

  const get = (query = {}) => request(app).get('/api/sessions').query(query)
  const mine = (res) => res.body.sessions.filter((s) => String(s.tutor.id) === String(tutorId))

  async function cleanUp () {
    const db = getDatabase()
    const tutor = await db.collection('users').findOne({ email: 'tutor@stud17-test.fr' })
    if (tutor) {
      await db.collection('sessions').deleteMany({ tutorId: tutor._id })
      await db.collection('users').deleteOne({ _id: tutor._id })
    }
  }

  beforeAll(async () => {
    await connectDatabase()
    await cleanUp()
    const db = getDatabase()
    tutorId = (await db.collection('users').insertOne({ name: 'Filter Tutor', email: 'tutor@stud17-test.fr', passwordHash: 'x', createdAt: new Date() })).insertedId
    const s = (subject, date) => ({ tutorId, subject, date, time: '10:00', endTime: '11:00', maxSeats: 5, status: 'Active', createdAt: new Date() })
    await db.collection('sessions').insertMany([
      s(MATH, inDays(10)),
      s(PHYSICS, inDays(11)),
      s(MATH, inDays(12))
    ])
  })

  afterAll(async () => {
    await cleanUp()
    await closeDatabase()
  })

  it('returns all sessions without filters', async () => {
    const res = await get()
    expect(res.status).toBe(200)
    expect(mine(res)).toHaveLength(3)
  })

  it('filters sessions by subject (case-insensitive)', async () => {
    const res = await get({ subject: MATH.toLowerCase() })
    expect(res.status).toBe(200)
    expect(res.body.sessions).toHaveLength(2)
    expect(res.body.sessions.every((s) => s.subject === MATH)).toBe(true)
  })

  it('filters sessions by date', async () => {
    const res = await get({ date: inDays(11) })
    expect(res.status).toBe(200)
    expect(mine(res).map((s) => s.subject)).toEqual([PHYSICS])
  })

  it('combines subject and date filters', async () => {
    const res = await get({ subject: MATH, date: inDays(10) })
    expect(res.status).toBe(200)
    expect(res.body.sessions).toHaveLength(1)
    expect(res.body.sessions[0]).toMatchObject({ subject: MATH, date: inDays(10) })
  })

  it('returns a message when no sessions match', async () => {
    const res = await get({ subject: 'Stud17Nothing' })
    expect(res.status).toBe(200)
    expect(res.body.sessions).toEqual([])
    expect(res.body.message).toBe('No sessions match your filters')
  })

  it('a past date returns no session (only upcoming ones are listed)', async () => {
    const res = await get({ subject: MATH, date: inDays(-1) })
    expect(res.status).toBe(200)
    expect(res.body.sessions).toEqual([])
  })

  it('resets filters to show all sessions', async () => {
    await get({ subject: MATH })
    const res = await get()
    expect(res.status).toBe(200)
    expect(mine(res)).toHaveLength(3)
  })

  it('rejects invalid dates', async () => {
    const invalid = await get({ date: '2026-13-45' })
    expect(invalid.status).toBe(400)
    expect(invalid.body.error).toBe('Invalid date')

    const format = await get({ date: '15/11/2026' })
    expect(format.status).toBe(400)
    expect(format.body.error).toBe('Date must use YYYY-MM-DD format')
  })
})
