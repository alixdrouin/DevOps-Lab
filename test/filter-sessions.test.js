import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import express from 'express'
import request from 'supertest'
import mongoose from 'mongoose'
import StudySession from '../src/models/StudySession.js'
import filterSessionsRouter from '../src/routes/auto/filter-sessions.route.js'

vi.setConfig({
  testTimeout: 30000,
  hookTimeout: 30000
})

const app = express()

app.use(express.json())
app.use(filterSessionsRouter)

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  return res.status(500).json({ error: error.message })
})

describe('STUD-17 - Filter Sessions', () => {
  const tutorId = new mongoose.Types.ObjectId()
  const sessionIds = Array.from(
    { length: 5 },
    () => new mongoose.Types.ObjectId()
  )

  const prefix = `STUD17-${tutorId}`
  const math = `${prefix}-Math`
  const physics = `${prefix}-Physics`
  const cpp = `${prefix}-C++`

  const sessions = [
    {
      _id: sessionIds[0],
      subject: math,
      date: '2027-01-15',
      time: '14:00'
    },
    {
      _id: sessionIds[1],
      subject: physics,
      date: '2027-01-16',
      time: '14:00'
    },
    {
      _id: sessionIds[2],
      subject: math,
      date: '2027-01-17',
      time: '09:00'
    },
    {
      _id: sessionIds[3],
      subject: math,
      date: '2027-01-15',
      time: '10:00'
    },
    {
      _id: sessionIds[4],
      subject: cpp,
      date: '2027-01-18',
      time: '11:00'
    }
  ]

  const ownSessions = (results) => {
    return results.filter(
      session => sessionIds.some(
        id => id.toString() === session._id
      )
    )
  }

  beforeAll(async () => {
    const uri = process.env.MONGODB_URI

    if (!uri || !uri.endsWith('/studymatch_test')) {
      throw new Error('Tests require the studymatch_test database')
    }

    await mongoose.connect(uri)

    await StudySession.insertMany(
      sessions.map(session => ({
        ...session,
        tutorId,
        place: 'Room A',
        maxSeats: 5,
        status: 'Active'
      }))
    )
  })

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      try {
        await StudySession.deleteMany({
          _id: { $in: sessionIds }
        })
      } finally {
        await mongoose.disconnect()
      }
    }
  })

  it('returns all sessions without filters', async () => {
    const res = await request(app).get('/api/sessions')

    expect(res.status).toBe(200)
    expect(ownSessions(res.body.sessions)).toHaveLength(5)
  })

  it('filters sessions by subject', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ subject: math })

    expect(res.status).toBe(200)
    expect(res.body.sessions).toHaveLength(3)
    expect(res.body.sessions.every(
      session => session.subject === math
    )).toBe(true)
  })

  it('filters sessions by date', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ date: '2027-01-16' })

    expect(res.status).toBe(200)

    const results = ownSessions(res.body.sessions)

    expect(results).toHaveLength(1)
    expect(results[0].subject).toBe(physics)
  })

  it('combines subject and date filters', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({
        subject: math,
        date: '2027-01-15'
      })

    expect(res.status).toBe(200)
    expect(res.body.sessions).toHaveLength(2)
    expect(res.body.sessions.every(
      session => session.subject === math
    )).toBe(true)
  })

  it('returns a message when no sessions match', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ subject: `${prefix}-Chemistry` })

    expect(res.status).toBe(200)
    expect(res.body.sessions).toEqual([])
    expect(res.body.message).toBe(
      'No sessions match your filters'
    )
  })

  it('resets filters to show all sessions', async () => {
    await request(app)
      .get('/api/sessions')
      .query({ subject: math })

    const res = await request(app).get('/api/sessions')

    expect(res.status).toBe(200)
    expect(ownSessions(res.body.sessions)).toHaveLength(5)
  })

  it('rejects invalid calendar dates', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ date: '2026-13-45' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Invalid date')
  })

  it('rejects invalid date formats', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ date: '15/01/2027' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe(
      'Date must use YYYY-MM-DD format'
    )
  })

  it('filters subjects without case sensitivity', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ subject: math.toUpperCase() })

    expect(res.status).toBe(200)
    expect(res.body.sessions).toHaveLength(3)
  })

  it('trims subject whitespace', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ subject: `  ${math}  ` })

    expect(res.status).toBe(200)
    expect(res.body.sessions).toHaveLength(3)
  })

  it('matches exact subjects only', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ subject: `${prefix}-Mat` })

    expect(res.status).toBe(200)
    expect(res.body.sessions).toEqual([])
  })

  it('handles special characters in subjects', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ subject: cpp })

    expect(res.status).toBe(200)
    expect(res.body.sessions).toHaveLength(1)
    expect(res.body.sessions[0].subject).toBe(cpp)
  })

  it('sorts sessions by date and time', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ subject: math })

    expect(res.status).toBe(200)

    const results = res.body.sessions.map(
      session => `${session.date} ${session.time}`
    )

    expect(results).toEqual([
      '2027-01-15 10:00',
      '2027-01-15 14:00',
      '2027-01-17 09:00'
    ])
  })

  it('ignores empty subject filters', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ subject: '   ' })

    expect(res.status).toBe(200)
    expect(ownSessions(res.body.sessions)).toHaveLength(5)
  })

  it('rejects repeated subject parameters', async () => {
    const res = await request(app)
      .get('/api/sessions?subject=Math&subject=Physics')

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Invalid subject')
  })

  it('rejects repeated date parameters', async () => {
    const res = await request(app)
      .get('/api/sessions?date=2027-01-15&date=2027-01-16')

    expect(res.status).toBe(400)
    expect(res.body.error).toBe(
      'Date must use YYYY-MM-DD format'
    )
  })

  it('returns persisted session information', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ subject: physics })

    expect(res.status).toBe(200)
    expect(res.body.sessions).toHaveLength(1)

    const session = res.body.sessions[0]

    expect(session._id).toBe(sessionIds[1].toString())
    expect(session.tutorId).toBe(tutorId.toString())
    expect(session.maxSeats).toBe(5)
    expect(session.status).toBe('Active')
    expect(session.place).toBe('Room A')
  })
})
