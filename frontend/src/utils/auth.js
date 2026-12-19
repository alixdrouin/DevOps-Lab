// The login token is kept per browser tab (sessionStorage)
export function getToken() {
  return sessionStorage.getItem('token')
}

export function getUserName() {
  return sessionStorage.getItem('userName') || ''
}

export function saveLogin(token, name) {
  sessionStorage.setItem('token', token)
  sessionStorage.setItem('userName', name || '')
}

export function clearLogin() {
  sessionStorage.removeItem('token')
  sessionStorage.removeItem('userName')
}

function readPayload() {
  const token = getToken()
  if (!token) return null

  try {
    const payload = token.split('.')[1]
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(base64))
  } catch {
    return null
  }
}

export function isLoggedIn() {
  const payload = readPayload()
  return Boolean(payload?.sub && payload.exp && payload.exp * 1000 > Date.now())
}

export function getCurrentUserId() {
  return isLoggedIn() ? readPayload().sub : null
}
