import request from 'supertest'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import { randomUUID } from 'node:crypto'
import app from '../src/app.js'
import User from '../src/models/User.js'

import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterAll
} from 'vitest'

describe('Profile API - Integration tests', () => {
  let profileId
  let otherProfileId
  let token
  let connected = false

  const originalSecret = process.env.JWT_SECRET
  const testPrefix = `stud9-test-${randomUUID()}`

  const validProfile = {
    name: 'Student Test',
    year: 4,
    major: 'Data Science',
    bio: 'Engineering student'
  }

  function createToken (id) {
    return jwt.sign(
      { sub: id },
      process.env.JWT_SECRET,
      {
        algorithm: 'HS256',
        expiresIn: '1h'
      }
    )
  }

  async function cleanTestUsers () {
    await User.deleteMany({
      email: {
        $regex: `^${testPrefix}-`
      }
    })
  }

  beforeAll(async () => {
    const uri = process.env.MONGODB_URI

    if (!uri?.endsWith('/studymatch_test')) {
      throw new Error('Tests must use studymatch_test')
    }

    process.env.JWT_SECRET =
      originalSecret || 'stud9-integration-test-secret'

    await mongoose.connect(uri)
    connected = true
  }, 30000)

  beforeEach(async () => {
    await cleanTestUsers()

    const user = await User.create({
      name: 'Student Test',
      email: `${testPrefix}-student@example.com`,
      passwordHash: 'fake-test-password-hash'
    })

    const otherUser = await User.create({
      name: 'Other Student',
      email: `${testPrefix}-other@example.com`,
      passwordHash: 'fake-test-password-hash'
    })

    profileId = user._id.toString()
    otherProfileId = otherUser._id.toString()
    token = createToken(profileId)
  }, 30000)

  afterAll(async () => {
    try {
      if (connected) {
        await cleanTestUsers()
      }
    } finally {
      try {
        await mongoose.disconnect()
      } finally {
        if (originalSecret === undefined) {
          delete process.env.JWT_SECRET
        } else {
          process.env.JWT_SECRET = originalSecret
        }
      }
    }
  }, 30000)

  it('lists profiles', async () => {
    const res = await request(app)
      .get('/api/profiles')

    expect(res.status).toBe(200)
    expect(Array.isArray(res.body)).toBe(true)

    expect(res.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: profileId,
          name: 'Student Test'
        })
      ])
    )
  })

  it('returns a profile by ID', async () => {
    const res = await request(app)
      .get(`/api/profiles/${profileId}`)

    expect(res.status).toBe(200)

    expect(res.body).toEqual({
      id: profileId,
      name: 'Student Test',
      year: null,
      major: '',
      bio: ''
    })
  })

  it('does not expose confidential information', async () => {
    const res = await request(app)
      .get(`/api/profiles/${profileId}`)

    expect(res.status).toBe(200)
    expect(res.body).not.toHaveProperty('email')
    expect(res.body).not.toHaveProperty('passwordHash')
    expect(res.body).not.toHaveProperty('password')
  })

  it('returns 404 for an unknown profile', async () => {
    const unknownId = new mongoose.Types.ObjectId().toString()

    const res = await request(app)
      .get(`/api/profiles/${unknownId}`)

    expect(res.status).toBe(404)
  })

  it('returns 404 for an invalid profile ID', async () => {
    const res = await request(app)
      .get('/api/profiles/invalid-id')

    expect(res.status).toBe(404)
  })

  it('completes an existing user profile', async () => {
    const res = await request(app)
      .put(`/api/profiles/${profileId}`)
      .set('Authorization', `Bearer ${token}`)
      .send(validProfile)

    expect(res.status).toBe(200)

    expect(res.body).toEqual({
      id: profileId,
      ...validProfile
    })

    const savedUser = await User.findById(profileId)

    expect(savedUser.year).toBe(4)
    expect(savedUser.major).toBe('Data Science')
    expect(savedUser.bio).toBe('Engineering student')
  })

  it('updates an existing profile and saves changes', async () => {
    await User.findByIdAndUpdate(profileId, validProfile)

    const updatedProfile = {
      ...validProfile,
      bio: 'Interested in artificial intelligence'
    }

    const res = await request(app)
      .put(`/api/profiles/${profileId}`)
      .set('Authorization', `Bearer ${token}`)
      .send(updatedProfile)

    expect(res.status).toBe(200)
    expect(res.body.bio).toBe(updatedProfile.bio)

    const getRes = await request(app)
      .get(`/api/profiles/${profileId}`)

    expect(getRes.status).toBe(200)
    expect(getRes.body.bio).toBe(updatedProfile.bio)
  })

  it('does not create duplicate users when updating', async () => {
    const res = await request(app)
      .put(`/api/profiles/${profileId}`)
      .set('Authorization', `Bearer ${token}`)
      .send(validProfile)

    expect(res.status).toBe(200)

    const count = await User.countDocuments({
      email: `${testPrefix}-student@example.com`
    })

    expect(count).toBe(1)
  })

  it('rejects an incomplete profile', async () => {
    const res = await request(app)
      .put(`/api/profiles/${profileId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Student Test'
      })

    expect(res.status).toBe(400)
  })

  it('rejects an invalid year', async () => {
    const res = await request(app)
      .put(`/api/profiles/${profileId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        ...validProfile,
        year: 6
      })

    expect(res.status).toBe(400)
  })

  it('rejects an update without authentication', async () => {
    const res = await request(app)
      .put(`/api/profiles/${profileId}`)
      .send(validProfile)

    expect(res.status).toBe(401)
  })

  it('prevents users from updating another profile', async () => {
    const res = await request(app)
      .put(`/api/profiles/${otherProfileId}`)
      .set('Authorization', `Bearer ${token}`)
      .send(validProfile)

    expect(res.status).toBe(403)
  })

  it('returns 404 when updating a nonexistent user', async () => {
    const unknownId = new mongoose.Types.ObjectId().toString()
    const unknownToken = createToken(unknownId)

    const res = await request(app)
      .put(`/api/profiles/${unknownId}`)
      .set('Authorization', `Bearer ${unknownToken}`)
      .send(validProfile)

    expect(res.status).toBe(404)
  })

  it('protects account information during profile updates', async () => {
    const res = await request(app)
      .put(`/api/profiles/${profileId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        ...validProfile,
        email: 'changed@example.com',
        passwordHash: 'changed-password'
      })

    expect(res.status).toBe(200)

    const user = await User.findById(profileId)
      .select('+passwordHash')

    expect(user.email).toBe(
      `${testPrefix}-student@example.com`
    )

    expect(user.passwordHash).toBe(
      'fake-test-password-hash'
    )
  })

  it('resets profile information without deleting the account', async () => {
    await User.findByIdAndUpdate(profileId, validProfile)

    const res = await request(app)
      .delete(`/api/profiles/${profileId}`)
      .set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(204)

    const user = await User.findById(profileId)
      .select('+passwordHash')

    expect(user).not.toBeNull()
    expect(user.name).toBe('Student Test')
    expect(user.email).toBe(
      `${testPrefix}-student@example.com`
    )
    expect(user.passwordHash).toBe(
      'fake-test-password-hash'
    )

    expect(user.year).toBeUndefined()
    expect(user.major).toBeUndefined()
    expect(user.bio).toBeUndefined()

    const getRes = await request(app)
      .get(`/api/profiles/${profileId}`)

    expect(getRes.status).toBe(200)

    expect(getRes.body).toEqual({
      id: profileId,
      name: 'Student Test',
      year: null,
      major: '',
      bio: ''
    })
  })

  it('rejects a reset without authentication', async () => {
    const res = await request(app)
      .delete(`/api/profiles/${profileId}`)

    expect(res.status).toBe(401)
  })

  it('prevents users from resetting another profile', async () => {
    const res = await request(app)
      .delete(`/api/profiles/${otherProfileId}`)
      .set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(403)
  })

  it('returns 404 when resetting a nonexistent profile', async () => {
    const unknownId = new mongoose.Types.ObjectId().toString()
    const unknownToken = createToken(unknownId)

    const res = await request(app)
      .delete(`/api/profiles/${unknownId}`)
      .set('Authorization', `Bearer ${unknownToken}`)

    expect(res.status).toBe(404)
  })
})
