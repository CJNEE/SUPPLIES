import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { errorMessage } from '../api'
import { homeFor, useAuth } from '../auth'
import Icon from '../components/Icon'
import { Alert } from '../components/ui'

const DEMO = [
  ['admin', 'admin123', 'Administrator'],
  ['custodian', 'custodian123', 'Inventory Custodian'],
  ['faculty1', 'faculty123', 'Faculty (Computer Science)'],
  ['faculty2', 'faculty123', 'Faculty (Business Admin)'],
]

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const user = await login(username, password)
      navigate(homeFor(user), { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-100 to-accent-50 p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-accent-600 text-white shadow">
            <Icon name="box" className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Departmental Supply &amp; Inventory Manager</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in to continue</p>
        </div>
        <form onSubmit={submit} className="card space-y-4 p-6">
          <Alert onClose={() => setError('')}>{error}</Alert>
          <label className="block">
            <span className="label">Username</span>
            <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus required />
          </label>
          <label className="block">
            <span className="label">Password</span>
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <div className="card mt-4 p-4">
          <div className="label mb-2">Demo accounts (click to fill)</div>
          <div className="grid grid-cols-2 gap-2">
            {DEMO.map(([u, p, r]) => (
              <button
                key={u}
                type="button"
                onClick={() => {
                  setUsername(u)
                  setPassword(p)
                }}
                className="rounded-md border border-slate-200 px-3 py-2 text-left text-xs hover:border-accent-500 hover:bg-accent-50"
              >
                <div className="font-semibold text-slate-800">{u}</div>
                <div className="text-slate-500">{r}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
