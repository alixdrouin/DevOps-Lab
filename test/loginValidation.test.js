import { describe, it, expect } from 'vitest'
import { validateLogin } from '../src/utils/loginValidation.js'

describe('validateLogin (STUD-7, unit)', () => {
  it('accepts a valid email and password', () => {
    const result = validateLogin({ email: 'alix@studymatch.fr', password: 'Password123!' })
    expect(result.valid).toBe(true)
  })

  it('puts the email in lowercase and removes spaces', () => {
    const result = validateLogin({ email: '  Alix@StudyMatch.fr ', password: 'Password123!' })
    expect(result.data.email).toBe('alix@studymatch.fr')
  })

  it('refuses a missing email', () => {
    const result = validateLogin({ password: 'Password123!' })
    expect(result.valid).toBe(false)
  })

  it('refuses a missing password', () => {
    const result = validateLogin({ email: 'alix@studymatch.fr' })
    expect(result.valid).toBe(false)
  })

  it('refuses an empty body', () => {
    expect(validateLogin(undefined).valid).toBe(false)
  })
})
