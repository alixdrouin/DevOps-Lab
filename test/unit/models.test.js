import mongoose from 'mongoose'
import { describe, it, expect } from 'vitest'
import Session from '../../src/models/Session.js'
import Registration from '../../src/models/Registration.js'

// Unit tests of the shared Mongoose models (no database needed: validateSync / schema only)
const id = () => new mongoose.Types.ObjectId()
const validSession = (extra = {}) => new Session({
  tutorId: id(),
  subject: 'Calculus',
  date: '2030-12-10',
  time: '14:00',
  endTime: '16:00',
  place: 'Room B204',
  maxSeats: 5,
  ...extra
})

describe('Session model', () => {
  it('uses the shared collection name and defaults to Active', () => {
    const session = validSession()
    expect(Session.collection.collectionName).toBe('sessions')
    expect(session.status).toBe('Active')
    expect(session.validateSync()).toBeUndefined()
  })

  it('requires tutorId, subject, date, time and maxSeats', () => {
    const errors = new Session({}).validateSync().errors
    for (const field of ['tutorId', 'subject', 'date', 'time', 'maxSeats']) {
      expect(errors).toHaveProperty(field)
    }
  })

  it('rejects a bad date / time format, a status outside Active/Cancelled and maxSeats < 1', () => {
    const errors = validSession({ date: '10/12/2030', time: '25:00', status: 'Scheduled', maxSeats: 0 }).validateSync().errors
    expect(Object.keys(errors).sort()).toEqual(['date', 'maxSeats', 'status', 'time'])
  })

  it('needs a place or an online link', async () => {
    await expect(validSession({ place: null }).validate()).rejects.toThrow('A place or an online link is required')
    await expect(validSession({ place: null, onlineLink: 'https://meet.example.com/x' }).validate()).resolves.toBeUndefined()
  })
})

describe('Registration model', () => {
  it('uses the shared collection name, defaults to Confirmed and names the timestamps registeredAt / updatedAt', () => {
    const registration = new Registration({ sessionId: id(), studentId: id() })
    expect(Registration.collection.collectionName).toBe('registrations')
    expect(registration.status).toBe('Confirmed')
    expect(registration.validateSync()).toBeUndefined()
    expect(Registration.schema.options.timestamps).toEqual({ createdAt: 'registeredAt', updatedAt: 'updatedAt' })
  })

  it('only accepts the common statuses', () => {
    const errors = new Registration({ sessionId: id(), studentId: id(), status: 'registered' }).validateSync().errors
    expect(errors).toHaveProperty('status')
  })

  it('hides the cancel token hash and allows one Confirmed registration per student and session', () => {
    expect(Registration.schema.path('cancelTokenHash').options.select).toBe(false)
    expect(Registration.schema.indexes()).toContainEqual([
      { sessionId: 1, studentId: 1 },
      expect.objectContaining({ unique: true, partialFilterExpression: { status: 'Confirmed' } })
    ])
  })
})
