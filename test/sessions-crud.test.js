import request from 'supertest'
import jwt from 'jsonwebtoken'
import app from '../src/app.js'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { connectDatabase, getDatabase, closeDatabase } from '../src/config/database.js'

describe('Lab 6 - Sessions CRUD', () => {
  let token
  let sessionId

  beforeAll(async () => {
    if (!process.env.MONGODB_URI?.endsWith('/studymatch_test')) {
      throw new Error('Tests must use studymatch_test')
    }

    await connectDatabase()

    token = jwt.sign({}, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: '1',
      expiresIn: '1h'
    })

    const res = await request(app)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        subject: 'LAB6_CRUD_TEST',
        date: '2030-12-20',
        time: '14:00',
        place: 'Room A10',
        maxSeats: 10
      })

    expect(res.status).toBe(201)
    sessionId = res.body.session.id
  })

  afterAll(async () => {
    if (sessionId) {
      await getDatabase().collection('sessions').deleteMany({
        subject: 'LAB6_CRUD_TEST'
      })
    }

    await closeDatabase()
  })

  it('retrieves all active sessions', async () => {
    const res = await request(app)
      .get('/api/sessions')

    expect(res.status).toBe(200)
    expect(Array.isArray(res.body.sessions)).toBe(true)
    expect(res.body.sessions.some(s => s._id === sessionId)).toBe(true)
  })

  it('retrieves a session by ID', async () => {
    const res = await request(app)
      .get(`/api/sessions/${sessionId}`)

    expect(res.status).toBe(200)
    expect(res.body.subject).toBe('LAB6_CRUD_TEST')
  })

  it('rejects an invalid session ID', async () => {
    const res = await request(app)
      .get('/api/sessions/invalid-id')

    expect(res.status).toBe(400)
  })

  it('updates a study session', async () => {
    const res = await request(app)
      .put(`/api/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ maxSeats: 15 })

    expect(res.status).toBe(200)
    expect(res.body.session.maxSeats).toBe(15)
  })

  it('rejects an update without authentication', async () => {
    const res = await request(app)
      .put(`/api/sessions/${sessionId}`)
      .send({ maxSeats: 20 })

    expect(res.status).toBe(401)
  })

  it('rejects an update by another user', async () => {
    const otherToken = jwt.sign({}, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: '2',
      expiresIn: '1h'
    })

    const res = await request(app)
      .put(`/api/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ maxSeats: 20 })

    expect(res.status).toBe(403)
  })

  it('cancels a session using DELETE', async () => {
    const res = await request(app)
      .delete(`/api/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(200)
    expect(res.body.status).toBe('Cancelled')
  })

  it('excludes cancelled sessions from the active list', async () => {
    const res = await request(app)
      .get('/api/sessions')

    expect(res.status).toBe(200)
    expect(res.body.sessions.some(s => s._id === sessionId)).toBe(false)
  })
})
