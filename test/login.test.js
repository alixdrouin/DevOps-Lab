import request from 'supertest'
import app from '../src/app.js'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { connectDatabase, getDatabase, closeDatabase } from '../src/config/database.js'
import { hashPassword } from '../src/utils/password.js'

describe('Login (STUD-7)', () => {
  // Create a test account in the test database before the tests
  beforeAll(async () => {
    await connectDatabase()
    await getDatabase().collection('users').deleteMany({ email: /^stud7-test-/ })
    await getDatabase().collection('users').insertOne({
      name: 'Alix',
      email: 'stud7-test-alix@example.com',
      passwordHash: await hashPassword('Password123!')
    })
  })

  // Remove the test account after the tests
  afterAll(async () => {
    await getDatabase().collection('users').deleteMany({ email: /^stud7-test-/ })
    await closeDatabase()
  })

  it('logs in with the right password and returns a token', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'stud7-test-alix@example.com', password: 'Password123!' })
    expect(res.status).toBe(200)
    expect(res.body.name).toBe('Alix')
    expect(typeof res.body.token).toBe('string')
  })

  it('refuses a wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'stud7-test-alix@example.com', password: 'wrong' })
    expect(res.status).toBe(401)
  })

  it('refuses an unknown email', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'stud7-test-nobody@example.com', password: 'Password123!' })
    expect(res.status).toBe(401)
  })

  it('refuses missing fields', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'stud7-test-alix@example.com' })
    expect(res.status).toBe(400)
  })

  it('logs out', async () => {
    const res = await request(app).post('/api/auth/logout')
    expect(res.status).toBe(200)
  })
})
