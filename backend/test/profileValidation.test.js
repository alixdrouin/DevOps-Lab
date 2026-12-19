import { describe, it, expect } from 'vitest'
import { validateProfile } from '../src/utils/profileValidation.js'

describe('Profile validation - Unit tests', () => {
  const validProfile = {
    name: 'Student Test',
    year: 4,
    major: 'Data Science',
    bio: 'Engineering student'
  }

  it('accepts a valid profile', () => {
    const result = validateProfile(validProfile)

    expect(result.valid).toBe(true)
    expect(result.data).toEqual(validProfile)
  })

  it('rejects a missing name', () => {
    const result = validateProfile({
      ...validProfile,
      name: undefined
    })

    expect(result.valid).toBe(false)
  })

  it('rejects an empty name', () => {
    const result = validateProfile({
      ...validProfile,
      name: '   '
    })

    expect(result.valid).toBe(false)
  })

  it('rejects a missing year', () => {
    const result = validateProfile({
      ...validProfile,
      year: undefined
    })

    expect(result.valid).toBe(false)
  })

  it('rejects a year provided as a string', () => {
    const result = validateProfile({
      ...validProfile,
      year: 'A4'
    })

    expect(result.valid).toBe(false)
  })

  it('rejects a year below 1', () => {
    const result = validateProfile({
      ...validProfile,
      year: 0
    })

    expect(result.valid).toBe(false)
  })

  it('rejects a year above 5', () => {
    const result = validateProfile({
      ...validProfile,
      year: 6
    })

    expect(result.valid).toBe(false)
  })

  it('rejects a decimal year', () => {
    const result = validateProfile({
      ...validProfile,
      year: 2.5
    })

    expect(result.valid).toBe(false)
  })

  it('rejects a missing major', () => {
    const result = validateProfile({
      ...validProfile,
      major: undefined
    })

    expect(result.valid).toBe(false)
  })

  it('rejects an invalid major type', () => {
    const result = validateProfile({
      ...validProfile,
      major: 123
    })

    expect(result.valid).toBe(false)
  })

  it('rejects an empty bio', () => {
    const result = validateProfile({
      ...validProfile,
      bio: ''
    })

    expect(result.valid).toBe(false)
  })

  it('rejects missing profile data', () => {
    expect(validateProfile(null).valid).toBe(false)
  })

  it('removes unnecessary whitespace', () => {
    const result = validateProfile({
      name: '  Student Test  ',
      year: 4,
      major: '  Data Science  ',
      bio: '  Engineering student  '
    })

    expect(result.valid).toBe(true)
    expect(result.data).toEqual(validProfile)
  })

  it('ignores unauthorized fields', () => {
    const result = validateProfile({
      ...validProfile,
      email: 'another@example.com',
      passwordHash: 'unauthorized-change'
    })

    expect(result.valid).toBe(true)
    expect(result.data).toEqual(validProfile)
    expect(result.data).not.toHaveProperty('email')
    expect(result.data).not.toHaveProperty('passwordHash')
  })
})
