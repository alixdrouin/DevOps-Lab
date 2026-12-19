import express from 'express'
import request from 'supertest'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import Subject from '../src/models/Subject.js'
import subjectsRouter from '../src/routes/auto/subjects.route.js'

// Small app with only the subjects routes
const app = express()
app.use(express.json())
app.use(subjectsRouter)

const userId = new mongoose.Types.ObjectId()
const otherUserId = new mongoose.Types.ObjectId()
let token
let otherSubjectId

// Helper: send a request with our login token
const auth = (req) => req.set('Authorization', `Bearer ${token}`)

describe('Subjects API (STUD-10, integration)', () => {
  beforeAll(async () => {
    const uri = process.env.MONGODB_URI
    // Protect the shared Atlas database
    if (!uri || !uri.endsWith('/studymatch_test')) {
      throw new Error('Tests must use studymatch_test')
    }
    await mongoose.connect(uri)

    // A login token for our test user (same format as the real login)
    token = jwt.sign({}, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: userId.toString(),
      expiresIn: '1h'
    })

    // A subject that belongs to someone else
    const other = await Subject.create({ userId: otherUserId, name: 'History', level: 'Beginner' })
    otherSubjectId = other._id.toString()
  }, 30000)

  afterAll(async () => {
    await Subject.deleteMany({ userId: { $in: [userId, otherUserId] } })
    await mongoose.disconnect()
  })

  it('refuses access without a token', async () => {
    const res = await request(app).get('/api/subjects')
    expect(res.status).toBe(401)
  })

  it('adds a subject', async () => {
    const res = await auth(request(app).post('/api/subjects')).send({ name: 'Maths', level: 'Advanced' })
    expect(res.status).toBe(201)
    expect(res.body.name).toBe('Maths')
    expect(res.body).toHaveProperty('id')
  })

  it('refuses a subject with missing fields', async () => {
    const res = await auth(request(app).post('/api/subjects')).send({ name: 'Chemistry' })
    expect(res.status).toBe(400)
  })

  it('lists only my subjects', async () => {
    const res = await auth(request(app).get('/api/subjects'))
    expect(res.status).toBe(200)
    expect(res.body.length).toBe(1)
    expect(res.body[0].name).toBe('Maths')
  })

  it('gets one of my subjects', async () => {
    const created = await auth(request(app).post('/api/subjects')).send({ name: 'Physics', level: 'Intermediate' })
    const res = await auth(request(app).get(`/api/subjects/${created.body.id}`))
    expect(res.status).toBe(200)
    expect(res.body.name).toBe('Physics')
  })

  it('does not show a subject of another user', async () => {
    const res = await auth(request(app).get(`/api/subjects/${otherSubjectId}`))
    expect(res.status).toBe(404)
  })

  it('refuses an invalid id', async () => {
    const res = await auth(request(app).get('/api/subjects/hello'))
    expect(res.status).toBe(400)
  })

  it('updates a subject', async () => {
    const created = await auth(request(app).post('/api/subjects')).send({ name: 'English', level: 'Beginner' })
    const res = await auth(request(app).put(`/api/subjects/${created.body.id}`)).send({ level: 'Expert' })
    expect(res.status).toBe(200)
    expect(res.body.level).toBe('Expert')
  })

  it('cannot update a subject of another user', async () => {
    const res = await auth(request(app).put(`/api/subjects/${otherSubjectId}`)).send({ level: 'Expert' })
    expect(res.status).toBe(404)
  })

  it('deletes a subject', async () => {
    const created = await auth(request(app).post('/api/subjects')).send({ name: 'Biology', level: 'Beginner' })
    const res = await auth(request(app).delete(`/api/subjects/${created.body.id}`))
    expect(res.status).toBe(204)
    const check = await auth(request(app).get(`/api/subjects/${created.body.id}`))
    expect(check.status).toBe(404)
  })

  it('returns 404 when deleting an unknown subject', async () => {
    const res = await auth(request(app).delete(`/api/subjects/${new mongoose.Types.ObjectId()}`))
    expect(res.status).toBe(404)
  })
})
