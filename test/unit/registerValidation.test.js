import { describe, it, expect } from 'vitest'
import { validateRegistration } from '../../src/utils/registerValidation.js'

describe('validateRegistration', () => {
  const validData = {
    name: 'Test Student',
    email: 'student@example.com',
    password: 'Password123'
  }

  it('accepts valid registration data', () => {
    expect(validateRegistration(validData)).toBeNull()
  })

  it('rejects missing name', () => {
    expect(validateRegistration({
      ...validData,
      name: ''
    })).toBe('All fields are required')
  })

  it('rejects missing email', () => {
    expect(validateRegistration({
      ...validData,
      email: undefined
    })).toBe('All fields are required')
  })

  it('rejects missing password', () => {
    expect(validateRegistration({
      ...validData,
      password: ''
    })).toBe('All fields are required')
  })

  it('rejects invalid email format', () => {
    expect(validateRegistration({
      ...validData,
      email: 'invalid-email'
    })).toBe('Invalid email address')
  })

  it('rejects empty registration data', () => {
    expect(validateRegistration({})).toBe('All fields are required')
  })

  it('rejects invalid field types', () => {
    expect(validateRegistration({
      ...validData,
      password: 123456
    })).toBe('All fields are required')
  })
})
