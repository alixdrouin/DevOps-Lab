import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'

describe('Profile CRUD API', () => {
  let profileId

  const profileData = {
    name: 'Student Test',
    year: 'A4',
    major: 'Data Science',
    bio: 'Engineering student'
  }

  beforeEach(async () => {
    const response = await request(app)
      .post('/api/profiles')
      .send(profileData)

    expect(response.status).toBe(201)
    profileId = response.body.id
  })

  // GET - List all profiles
  it('should return all profiles', async () => {
    const response = await request(app)
      .get('/api/profiles')

    expect(response.status).toBe(200)
    expect(Array.isArray(response.body)).toBe(true)
    expect(response.body).toContainEqual({
      id: profileId,
      ...profileData
    })
  })

  // GET - Existing profile
  it('should return a profile by ID', async () => {
    const response = await request(app)
      .get(`/api/profiles/${profileId}`)

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      id: profileId,
      ...profileData
    })
  })

  // GET - Non-existing profile
  it('should return 404 for an unknown profile', async () => {
    const response = await request(app)
      .get('/api/profiles/999999')

    expect(response.status).toBe(404)
  })

  // POST - Create profile
  it('should create a new profile', async () => {
    const response = await request(app)
      .post('/api/profiles')
      .send(profileData)

    expect(response.status).toBe(201)
    expect(response.body.id).toBeDefined()
    expect(response.body.id).not.toBe(profileId)
    expect(response.body.name).toBe(profileData.name)
  })

  // POST - Missing fields
  it('should reject incomplete profile data', async () => {
    const response = await request(app)
      .post('/api/profiles')
      .send({ name: 'Student Test' })

    expect(response.status).toBe(400)
  })

  // PUT - Update profile
  it('should update an existing profile', async () => {
    const updatedData = {
      ...profileData,
      bio: 'Updated biography'
    }

    const response = await request(app)
      .put(`/api/profiles/${profileId}`)
      .send(updatedData)

    expect(response.status).toBe(200)
    expect(response.body.bio).toBe('Updated biography')

    const check = await request(app)
      .get(`/api/profiles/${profileId}`)

    expect(check.body.bio).toBe('Updated biography')
  })

  // PUT - Non-existing profile
  it('should return 404 when updating an unknown profile', async () => {
    const response = await request(app)
      .put('/api/profiles/999999')
      .send(profileData)

    expect(response.status).toBe(404)
  })

  // PUT - Missing fields
  it('should reject incomplete update data', async () => {
    const response = await request(app)
      .put(`/api/profiles/${profileId}`)
      .send({ name: 'Student Test' })

    expect(response.status).toBe(400)
  })

  // DELETE - Existing profile
  it('should delete an existing profile', async () => {
    const response = await request(app)
      .delete(`/api/profiles/${profileId}`)

    expect(response.status).toBe(204)

    const check = await request(app)
      .get(`/api/profiles/${profileId}`)

    expect(check.status).toBe(404)
  })

  // DELETE - Non-existing profile
  it('should return 404 when deleting an unknown profile', async () => {
    const response = await request(app)
      .delete('/api/profiles/999999')

    expect(response.status).toBe(404)
  })
})
