import { createContext, useContext, useState } from 'react'
import api from './api'

const AuthContext = createContext(null)

export const isManager = (user) => user && (user.role === 'admin' || user.role === 'custodian')
export const homeFor = (user) => (isManager(user) ? '/manage/dashboard' : '/faculty/dashboard')

function loadUser() {
  try {
    return JSON.parse(localStorage.getItem('user'))
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser)

  async function login(username, password) {
    const { data } = await api.post('/auth/login/', { username, password })
    localStorage.setItem('token', data.token)
    localStorage.setItem('user', JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }

  async function logout() {
    try {
      await api.post('/auth/logout/')
    } catch {
      /* token may already be invalid */
    }
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
  }

  function updateUser(u) {
    localStorage.setItem('user', JSON.stringify(u))
    setUser(u)
  }

  return <AuthContext.Provider value={{ user, login, logout, updateUser }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
