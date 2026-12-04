import { describe, it, expect } from 'vitest'
import {
  validateForgotPassword,
  validateResetPassword
} from '../src/utils/resetPasswordValidation.js'

const validToken = 'a'.repeat(64)

describe('STUD-8: Forgot password validation', () => {
  it('accepts a valid email', () => {
    const result = validateForgotPassword({
      email: 'student@example.com'
    })
    expect(result.valid).toBe(true)
    expect(result.data.email).toBe('student@example.com')
  })

  it('normalizes the email', () => {
    const result = validateForgotPassword({
      email: '  STUDENT@EXAMPLE.COM  '
    })
    expect(result.valid).toBe(true)
    expect(result.data.email).toBe('student@example.com')
  })

  it.each([
    {},
    { email: '' },
    { email: '   ' },
    { email: 123 },
    null
  ])('rejects invalid email input: %j', (data) => {
    expect(validateForgotPassword(data).valid).toBe(false)
  })
})

describe('STUD-8: Reset password validation', () => {
  it('accepts a valid token and password', () => {
    const result = validateResetPassword({
      token: validToken,
      newPassword: 'NewPassword123!'
    })
    expect(result.valid).toBe(true)
    expect(result.data.token).toBe(validToken)
    expect(result.data.newPassword).toBe('NewPassword123!')
  })

  it.each([
    undefined,
    '',
    'abc',
    'z'.repeat(64),
    123
  ])('rejects invalid token: %j', (token) => {
    expect(validateResetPassword({
      token,
      newPassword: 'NewPassword123!'
    }).valid).toBe(false)
  })

  it.each([
    undefined,
    '1234567',
    12345678,
    'a'.repeat(73),
    'é'.repeat(37)
  ])('rejects invalid password: %j', (newPassword) => {
    expect(validateResetPassword({
      token: validToken,
      newPassword
    }).valid).toBe(false)
  })

  it.each([
    'Password',
    'a'.repeat(72)
  ])('accepts valid password length: %j', (newPassword) => {
    expect(validateResetPassword({
      token: validToken,
      newPassword
    }).valid).toBe(true)
  })

  it('rejects a null request body', () => {
    expect(validateResetPassword(null).valid).toBe(false)
  })
})
