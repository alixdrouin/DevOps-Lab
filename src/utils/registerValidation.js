export function validateRegistration (data) {
  const { name, email, password } = data ?? {}

  if (
    typeof name !== 'string' ||
    !name.trim() ||
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !password
  ) {
    return 'All fields are required'
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return 'Invalid email address'
  }

  return null
}
