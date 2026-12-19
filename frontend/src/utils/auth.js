export function getCurrentUserId() {
  const token = sessionStorage.getItem('token')

  if (!token) return null

  try {
    const payload = token.split('.')[1]
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const decoded = JSON.parse(atob(base64))

    if (!decoded.exp || decoded.exp * 1000 <= Date.now()) {
      return null
    }

    return decoded.sub || null
  } catch {
    return null
  }
}
