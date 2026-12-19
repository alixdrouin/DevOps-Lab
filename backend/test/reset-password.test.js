import express from 'express'
import request from 'supertest'
import mongoose from 'mongoose'
import { randomUUID, createHash } from 'node:crypto'
import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterAll,
  vi
} from 'vitest'

import User from '../src/models/User.js'
import resetPasswordRouter from '../src/routes/auto/reset-password.route.js'
import {
  hashPassword,
  verifyPassword
} from '../src/utils/password.js'
import { sendResetEmail } from '../src/services/email.service.js'

vi.setConfig({ testTimeout: 30000, hookTimeout: 30000 })

const sentEmails = vi.hoisted(() => [])

vi.mock('../src/services/email.service.js', () => ({
  sendResetEmail: vi.fn(async (email, resetLink) => {
    sentEmails.push({ to: email, resetLink })
  })
}))

const app = express()
app.use(express.json())
app.use(resetPasswordRouter)

const prefix = `stud8-test-${randomUUID()}-`
const email = `${prefix}student@example.com`
const originalPassword = 'OriginalPassword123!'
const newPassword = 'NewPassword123!'

let user
let originalPasswordHash
let databaseReady = false

async function cleanup () {
  await User.deleteMany({
    email: { $regex: `^${prefix}` }
  })
}

beforeAll(async () => {
  const uri = process.env.MONGODB_URI

  // Protect the shared Atlas database
  if (!uri || !uri.endsWith('/studymatch_test')) {
    throw new Error('Tests must use studymatch_test')
  }

  await mongoose.connect(uri)
  databaseReady = true

  originalPasswordHash = await hashPassword(originalPassword)
}, 30000)

beforeEach(async () => {
  await cleanup()

  sentEmails.length = 0

  vi.mocked(sendResetEmail).mockReset()

  vi.mocked(sendResetEmail).mockImplementation(
    async (to, resetLink) => {
      sentEmails.push({ to, resetLink })
    }
  )

  user = await User.create({
    name: 'STUD-8 Test Student',
    email,
    passwordHash: originalPasswordHash
  })
})

afterAll(async () => {
  try {
    if (databaseReady) {
      await cleanup()
    }
  } finally {
    await mongoose.disconnect()
  }
})

async function requestResetLink () {
  const response = await request(app)
    .post('/api/auth/forgot-password')
    .send({ email })

  expect(response.status).toBe(200)
  expect(sentEmails).toHaveLength(1)

  return new URL(sentEmails[0].resetLink)
    .searchParams.get('token')
}

async function getStoredUser () {
  return User.findById(user._id)
    .select('+passwordHash +resetTokenHash +resetTokenExpiresAt')
    .lean()
}

async function resetWithToken (token, password = newPassword) {
  return request(app)
    .post('/api/auth/reset-password')
    .send({
      token,
      newPassword: password
    })
}

describe('STUD-8: MongoDB password reset integration', () => {
  it('accepts a password reset request', async () => {
    const response = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email })

    expect(response.status).toBe(200)
    expect(sentEmails).toHaveLength(1)
    expect(sentEmails[0].to).toBe(email)
  })

  it('does not reveal whether an email exists', async () => {
    const knownResponse = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email })

    const unknownResponse = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: `${prefix}unknown@example.com` })

    expect(unknownResponse.status).toBe(200)
    expect(unknownResponse.body).toEqual(knownResponse.body)
    expect(sentEmails).toHaveLength(1)
  })

  it('rejects a missing email', async () => {
    const response = await request(app)
      .post('/api/auth/forgot-password')
      .send({})

    expect(response.status).toBe(400)
  })

  it('rejects an email containing only spaces', async () => {
    const response = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: '   ' })

    expect(response.status).toBe(400)
  })

  it('rejects a non-string email', async () => {
    const response = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 123 })

    expect(response.status).toBe(400)
  })

  it('accepts an email regardless of letter case', async () => {
    const response = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: email.toUpperCase() })

    expect(response.status).toBe(200)
    expect(sentEmails).toHaveLength(1)
  })

  it('sends a reset link containing a valid token', async () => {
    const token = await requestResetLink()

    expect(token).toMatch(/^[a-f0-9]{64}$/)
  })

  it('stores only the hashed reset token in MongoDB', async () => {
    const token = await requestResetLink()
    const storedUser = await getStoredUser()

    const expectedHash = createHash('sha256')
      .update(token)
      .digest('hex')

    expect(storedUser.resetTokenHash).toBe(expectedHash)
    expect(storedUser.resetTokenHash).not.toBe(token)
  })

  it('stores a token expiration of approximately 15 minutes', async () => {
    const before = Date.now()

    await requestResetLink()

    const storedUser = await getStoredUser()
    const expiration = storedUser.resetTokenExpiresAt.getTime()

    expect(expiration).toBeGreaterThanOrEqual(
      before + 15 * 60 * 1000
    )

    expect(expiration).toBeLessThanOrEqual(
      Date.now() + 15 * 60 * 1000
    )
  })

  it('hides sensitive fields by default', async () => {
    await requestResetLink()

    const storedUser = await User.findById(user._id).lean()

    expect(storedUser.passwordHash).toBeUndefined()
    expect(storedUser.resetTokenHash).toBeUndefined()
    expect(storedUser.resetTokenExpiresAt).toBeUndefined()
  })

  it('rejects an invalid token', async () => {
    const response = await resetWithToken('a'.repeat(64))

    expect(response.status).toBe(400)
  })

  it('rejects an empty token', async () => {
    const response = await resetWithToken('')

    expect(response.status).toBe(400)
  })

  it('rejects a short password', async () => {
    const token = await requestResetLink()
    const response = await resetWithToken(token, '123')

    expect(response.status).toBe(400)
  })

  it('updates and hashes the password in MongoDB', async () => {
    const token = await requestResetLink()
    const response = await resetWithToken(token)

    expect(response.status).toBe(200)
    expect(response.body.message).toBe('Password reset successful')

    const storedUser = await getStoredUser()

    expect(storedUser.passwordHash).not.toBe(newPassword)
    expect(storedUser.passwordHash).not.toBe(originalPasswordHash)

    expect(
      await verifyPassword(newPassword, storedUser.passwordHash)
    ).toBe(true)

    expect(
      await verifyPassword(originalPassword, storedUser.passwordHash)
    ).toBe(false)
  })

  it('invalidates the token after a successful reset', async () => {
    const token = await requestResetLink()

    const response = await resetWithToken(token)
    expect(response.status).toBe(200)

    const storedUser = await getStoredUser()

    expect(storedUser.resetTokenHash).toBeUndefined()
    expect(storedUser.resetTokenExpiresAt).toBeUndefined()
  })

  it('prevents reuse of a reset token', async () => {
    const token = await requestResetLink()

    const first = await resetWithToken(token)
    const second = await resetWithToken(token, 'AnotherPassword123!')

    expect(first.status).toBe(200)
    expect(second.status).toBe(400)
  })

  it('rejects expired reset tokens', async () => {
    const token = await requestResetLink()

    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          resetTokenExpiresAt: new Date(Date.now() - 1000)
        }
      }
    )

    const response = await resetWithToken(token)

    expect(response.status).toBe(400)

    const storedUser = await getStoredUser()

    expect(storedUser.passwordHash).toBe(originalPasswordHash)
  })

  it('invalidates an older token when a new one is requested', async () => {
    const firstToken = await requestResetLink()

    sentEmails.length = 0

    const secondToken = await requestResetLink()

    expect(secondToken).not.toBe(firstToken)

    const firstResponse = await resetWithToken(firstToken)
    const secondResponse = await resetWithToken(secondToken)

    expect(firstResponse.status).toBe(400)
    expect(secondResponse.status).toBe(200)
  })

  it('preserves the generic response when email delivery fails', async () => {
    vi.mocked(sendResetEmail).mockRejectedValueOnce(
      new Error('SMTP unavailable')
    )

    const response = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email })

    expect(response.status).toBe(200)

    expect(response.body.message).toBe(
      'If this email exists, a reset link will be sent.'
    )

    const storedUser = await getStoredUser()

    expect(storedUser.resetTokenHash).toBeUndefined()
    expect(storedUser.resetTokenExpiresAt).toBeUndefined()
  })

  it('rejects a reset link when the user no longer exists', async () => {
    const token = await requestResetLink()

    await User.deleteOne({ _id: user._id })

    const response = await resetWithToken(token)

    expect(response.status).toBe(400)
  })

  it('allows only one successful concurrent password reset', async () => {
    const token = await requestResetLink()

    const responses = await Promise.all([
      resetWithToken(token, 'FirstPassword123!'),
      resetWithToken(token, 'SecondPassword123!')
    ])

    const statuses = responses.map(response => response.status).sort()

    expect(statuses).toEqual([200, 400])
  })

  it('does not modify other profile information', async () => {
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          year: 4,
          major: 'Data Science',
          bio: 'Engineering student'
        }
      }
    )

    const token = await requestResetLink()
    const response = await resetWithToken(token)

    expect(response.status).toBe(200)

    const storedUser = await getStoredUser()

    expect(storedUser.email).toBe(email)
    expect(storedUser.name).toBe('STUD-8 Test Student')
    expect(storedUser.year).toBe(4)
    expect(storedUser.major).toBe('Data Science')
    expect(storedUser.bio).toBe('Engineering student')
  })
})
