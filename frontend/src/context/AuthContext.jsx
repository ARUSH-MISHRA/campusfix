import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('cf_user')) || null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser)
  const [checking, setChecking] = useState(Boolean(localStorage.getItem('cf_token')))

  const saveSession = (data) => {
    localStorage.setItem('cf_token', data.access_token)
    localStorage.setItem('cf_user', JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }

  const login = async (email, password) => {
    const { data } = await api.post('/api/auth/login', { email, password })
    return saveSession(data)
  }

  const register = async (payload) => {
    const { data } = await api.post('/api/auth/register', payload)
    return saveSession(data)
  }

  const logout = useCallback(() => {
    localStorage.removeItem('cf_token')
    localStorage.removeItem('cf_user')
    setUser(null)
  }, [])

  // Validate a stored token once on page load
  useEffect(() => {
    if (!localStorage.getItem('cf_token')) return
    api
      .get('/api/auth/me')
      .then(({ data }) => {
        setUser(data)
        localStorage.setItem('cf_user', JSON.stringify(data))
      })
      .catch(() => {})
      .finally(() => setChecking(false))
  }, [])

  // The API client fires this event when the token is rejected
  useEffect(() => {
    const handler = () => setUser(null)
    window.addEventListener('cf-logout', handler)
    return () => window.removeEventListener('cf-logout', handler)
  }, [])

  return (
    <AuthContext.Provider value={{ user, checking, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
