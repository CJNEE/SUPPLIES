import { useState } from 'react'
import api, { errorMessage } from '../../api'
import { useAuth } from '../../auth'
import { Alert, Field, PageHeader } from '../../components/ui'

export default function Profile() {
  const { user, updateUser } = useAuth()
  const [form, setForm] = useState({ name: user.name, email: user.email, department: user.department, position: user.position })
  const [msg, setMsg] = useState({})
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function save(e) {
    e.preventDefault()
    try {
      const { data } = await api.patch('/auth/me/', form)
      updateUser(data)
      setMsg({ ok: 'Profile updated.' })
    } catch (err) {
      setMsg({ err: errorMessage(err) })
    }
  }

  return (
    <>
      <PageHeader title="My Profile" subtitle="Your account details" />
      <form onSubmit={save} className="card max-w-2xl space-y-4 p-5">
        <Alert type="success" onClose={() => setMsg({})}>{msg.ok}</Alert>
        <Alert onClose={() => setMsg({})}>{msg.err}</Alert>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Username"><input className="input" value={user.username} disabled /></Field>
          <Field label="Role"><input className="input" value={user.role_display} disabled /></Field>
          <Field label="Full Name"><input className="input" value={form.name} onChange={set('name')} required /></Field>
          <Field label="Email"><input className="input" type="email" value={form.email} onChange={set('email')} /></Field>
          <Field label="Department"><input className="input" value={form.department} onChange={set('department')} /></Field>
          <Field label="Position"><input className="input" value={form.position} onChange={set('position')} /></Field>
        </div>
        <div className="flex justify-end"><button className="btn-primary">Save Changes</button></div>
      </form>
    </>
  )
}
