import { describe, it, expect } from 'vitest'
import { validateNewSubject, validateSubjectUpdate } from '../src/utils/subjectValidation.js'

describe('validateNewSubject (STUD-10, unit)', () => {
  it('accepts a name and a level', () => {
    const result = validateNewSubject({ name: 'Maths', level: 'Advanced' })
    expect(result.valid).toBe(true)
  })

  it('removes the spaces around the values', () => {
    const result = validateNewSubject({ name: '  Maths ', level: ' Advanced ' })
    expect(result.data).toEqual({ name: 'Maths', level: 'Advanced' })
  })

  it('refuses a missing level', () => {
    expect(validateNewSubject({ name: 'Maths' }).valid).toBe(false)
  })

  it('refuses an empty name', () => {
    expect(validateNewSubject({ name: '   ', level: 'Advanced' }).valid).toBe(false)
  })

  it('refuses an empty body', () => {
    expect(validateNewSubject(undefined).valid).toBe(false)
  })
})

describe('validateSubjectUpdate (STUD-10, unit)', () => {
  it('accepts only a new level', () => {
    const result = validateSubjectUpdate({ level: 'Expert' })
    expect(result.data).toEqual({ level: 'Expert' })
  })

  it('refuses an update with nothing to change', () => {
    expect(validateSubjectUpdate({}).valid).toBe(false)
  })

  it('refuses an empty name', () => {
    expect(validateSubjectUpdate({ name: '' }).valid).toBe(false)
  })
})
