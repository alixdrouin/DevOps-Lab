// STUD-7: Check the login form data before using the database
export function validateLogin (data) {
  const { email, password } = data ?? {}

  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return { valid: false, error: 'Email and password are required' }
  }

  return {
    valid: true,
    data: { email: email.trim().toLowerCase(), password }
  }
}
