import { describe, it, expect, vi, beforeEach } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'
import { getDatabase } from '../src/config/database.js'

vi.mock('../src/config/database.js', () => ({
  getDatabase: vi.fn(),
  connectDatabase: vi.fn(),
  closeDatabase: vi.fn()
}))

describe('STUD-17 - Filter Sessions', () => {
  const sessions = [
    {
      subject: 'Math',
      date: '2026-11-15',
      time: '10:00',
      status: 'Active'
    },
    {
      subject: 'Physics',
      date: '2026-11-16',
      time: '14:00',
      status: 'Active'
    },
    {
      subject: 'Math',
      date: '2026-11-17',
      time: '09:00',
      status: 'Active'
    },
    {
      subject: 'Math',
      date: '2026-11-18',
      time: '11:00',
      status: 'Cancelled'
    }
  ]

  beforeEach(() => {
    vi.clearAllMocks()

    getDatabase.mockReturnValue({
      collection: () => ({
        find: (filters) => {
          const results = sessions.filter(session => {
            const subjectMatches =
              !filters.subject ||
              filters.subject.test(session.subject)

            const dateMatches =
              !filters.date ||
              session.date === filters.date

            const statusMatches =
              !filters.status ||
              session.status === filters.status

            return subjectMatches &&
              dateMatches &&
              statusMatches
          })

          return {
            sort: () => ({
              toArray: async () => results
            })
          }
        }
      })
    })
  })

  it('returns all active sessions without filters', async () => {
    const res = await request(app).get('/api/sessions')

    expect(res.status).toBe(200)
    expect(res.body.sessions).toHaveLength(3)
  })

  it('filters sessions by subject', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ subject: 'Math' })

    expect(res.status).toBe(200)
    expect(res.body.sessions).toHaveLength(2)
    expect(res.body.sessions.every(s => s.subject === 'Math')).toBe(true)
  })

  it('filters sessions by date', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ date: '2026-11-16' })

    expect(res.status).toBe(200)
    expect(res.body.sessions).toHaveLength(1)
    expect(res.body.sessions[0].subject).toBe('Physics')
  })

  it('combines subject and date filters', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({
        subject: 'Math',
        date: '2026-11-15'
      })

    expect(res.status).toBe(200)
    expect(res.body.sessions).toHaveLength(1)
    expect(res.body.sessions[0].subject).toBe('Math')
  })

  it('returns a message when no sessions match', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ subject: 'Chemistry' })

    expect(res.status).toBe(200)
    expect(res.body.sessions).toEqual([])
    expect(res.body.message).toBe('No sessions match your filters')
  })

  it('resets filters to show all active sessions', async () => {
    await request(app)
      .get('/api/sessions')
      .query({ subject: 'Math' })

    const res = await request(app).get('/api/sessions')

    expect(res.status).toBe(200)
    expect(res.body.sessions).toHaveLength(3)
  })

  it('rejects invalid dates', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .query({ date: '2026-13-45' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Invalid date')
  })

  it('excludes cancelled sessions', async () => {
    const res = await request(app)
      .get('/api/sessions')

    expect(res.status).toBe(200)
    expect(res.body.sessions.every(s => s.status === 'Active')).toBe(true)
  })
})
