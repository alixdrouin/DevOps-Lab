export function validateForgotPassword (data) {
  const { email } = data ?? {}

  if (typeof email !== 'string' || !email.trim()) {
    return {
      valid: false,
      error: 'Email is required'
    }
  }

  return {
    valid: true,
    data: {
      email: email.trim().toLowerCase()
    }
  }
}

export function validateResetPassword (data) {
  const { token, newPassword } = data ?? {}

  if (
    typeof token !== 'string' ||
    !/^[a-f0-9]{64}$/.test(token) ||
    typeof newPassword !== 'string' ||
    newPassword.length < 8 ||
    Buffer.byteLength(newPassword, 'utf8') > 72
  ) {
    return {
      valid: false,
      error: 'A valid token and a password of at least 8 characters and at most 72 bytes are required'
    }
  }

  return {
    valid: true,
    data: {
      token,
      newPassword
    }
  }
}
