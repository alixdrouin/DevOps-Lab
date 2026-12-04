import express from 'express'
import request from 'supertest'
import mongoose from 'mongoose'
import { randomUUID } from 'node:crypto'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import User from '../src/models/User.js'
import loginRouter from '../src/routes/auto/login.route.js'
import { hashPassword } from '../src/utils/password.js'

// Small app with only the login routes
const app = express()
app.use(express.json())
app.use(loginRouter)

const prefix = `stud7-test-${randomUUID()}-`
const email = `${prefix}alix@example.com`
const password = 'Password123!'

describe('Login API (STUD-7, integration)', () => {
  beforeAll(async () => {
    const uri = process.env.MONGODB_URI
    // Protect the shared Atlas database
    if (!uri || !uri.endsWith('/studymatch_test')) {
      throw new Error('Tests must use studymatch_test')
    }
    await mongoose.connect(uri)
    await User.create({ name: 'Alix', email, passwordHash: await hashPassword(password) })
  }, 30000)

  afterAll(async () => {
    await User.deleteMany({ email: { $regex: `^${prefix}` } })
    await mongoose.disconnect()
  })

  it('logs in with the right password and returns a token', async () => {
    const res = await request(app).post('/api/auth/login').send({ email, password })
    expect(res.status).toBe(200)
    expect(res.body.name).toBe('Alix')
    expect(typeof res.body.token).toBe('string')
  })

  it('accepts the email in capital letters', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: email.toUpperCase(), password })
    expect(res.status).toBe(200)
  })

  it('refuses a wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email, password: 'wrong' })
    expect(res.status).toBe(401)
  })

  it('refuses an unknown email', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: `${prefix}nobody@example.com`, password })
    expect(res.status).toBe(401)
  })

  it('refuses missing fields', async () => {
    const res = await request(app).post('/api/auth/login').send({ email })
    expect(res.status).toBe(400)
  })

  it('logs out', async () => {
    const res = await request(app).post('/api/auth/logout')
    expect(res.status).toBe(200)
  })
})
