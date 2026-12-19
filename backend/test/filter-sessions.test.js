import request from 'supertest'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import app from '../src/app.js'
import mongoose from 'mongoose'
import User from '../src/models/User.js'
import Session from '../src/models/Session.js'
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
    const tutor = await User.findOne({ email: 'tutor@stud17-test.fr' }).lean()
    if (tutor) {
      await Session.deleteMany({ tutorId: tutor._id })
      await User.deleteOne({ _id: tutor._id })
    }
  }

  beforeAll(async () => {
    if (!process.env.MONGODB_URI?.endsWith('/studymatch_test')) throw new Error('Tests must use studymatch_test')
    await mongoose.connect(process.env.MONGODB_URI)
    await cleanUp()
    tutorId = (await User.create({ name: 'Filter Tutor', email: 'tutor@stud17-test.fr', passwordHash: 'x' }))._id
    const s = (subject, date) => ({ tutorId, subject, date, time: '10:00', endTime: '11:00', place: 'Room A1', maxSeats: 5 })
    await Session.insertMany([
      s(MATH, inDays(10)),
      s(PHYSICS, inDays(11)),
      s(MATH, inDays(12))
    ])
  }, 30000)

  afterAll(async () => {
    await cleanUp()
    await mongoose.disconnect()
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
