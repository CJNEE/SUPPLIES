import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../api'
import { useAuth } from '../../auth'
import { Alert, Badge, Field, Loading, Modal, PageHeader } from '../../components/ui'

const EMPTY = { username: '', name: '', email: '', department: '', position: '', role: 'faculty', is_active: true, password: '' }
const ROLES = [['admin', 'Administrator'], ['custodian', 'Inventory Custodian'], ['faculty', 'Faculty / Staff']]

export default function Users() {
  const { user: me } = useAuth()
  const [users, setUsers] = useState(null)
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => api.get('/users/').then((r) => setUsers(r.data)).catch((e) => setError(errorMessage(e)))
  useEffect(() => { load() }, [])

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const body = { ...form }
      if (form.id && !body.password) delete body.password
      if (form.id) await api.patch(`/users/${form.id}/`, body)
      else await api.post('/users/', body)
      setNotice(`Saved ${form.username}.`)
      setForm(null)
      load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function toggleActive(u) {
    try {
      await api.patch(`/users/${u.id}/`, { is_active: !u.is_active })
      setNotice(`${u.username} ${u.is_active ? 'deactivated' : 'reactivated'}.`)
      load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  return (
    <>
      <PageHeader title="User Management" subtitle="Add, edit, deactivate users and assign roles">
        <button className="btn-primary" onClick={() => { setError(''); setForm({ ...EMPTY }) }}>+ Add User</button>
      </PageHeader>
      {!form && <Alert onClose={() => setError('')}>{error}</Alert>}
      <Alert type="success" onClose={() => setNotice('')}>{notice}</Alert>
      <div className="card overflow-x-auto">
        {!users ? <Loading /> : (
          <table className="table">
            <thead><tr><th>Username</th><th>Name</th><th>Email</th><th>Department</th><th>Position</th><th>Role</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className={u.is_active ? '' : 'opacity-60'}>
                  <td className="font-mono text-xs">{u.username}</td>
                  <td className="font-medium">{u.name}</td>
                  <td className="text-slate-600">{u.email}</td>
                  <td>{u.department}</td>
                  <td className="text-slate-600">{u.position}</td>
                  <td>{u.role_display}</td>
                  <td><Badge value={u.is_active ? 'In Stock' : 'Out of Stock'} label={u.is_active ? 'Active' : 'Inactive'} /></td>
                  <td className="space-x-3 text-right whitespace-nowrap">
                    <button className="text-sm font-medium text-accent-600 hover:underline" onClick={() => { setError(''); setForm({ ...u, password: '' }) }}>Edit</button>
                    {u.id !== me.id && (
                      <button className={`text-sm font-medium hover:underline ${u.is_active ? 'text-red-600' : 'text-emerald-600'}`} onClick={() => toggleActive(u)}>
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal
        open={!!form}
        title={form?.id ? `Edit User — ${form.username}` : 'Add User'}
        onClose={() => setForm(null)}
        footer={<><button className="btn-secondary" onClick={() => setForm(null)}>Cancel</button><button className="btn-primary" form="user-form" disabled={busy}>Save</button></>}
      >
        {form && (
          <form id="user-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Alert>{error}</Alert></div>
            <Field label="Username"><input className="input" value={form.username} onChange={set('username')} required /></Field>
            <Field label="Full Name"><input className="input" value={form.name} onChange={set('name')} required /></Field>
            <Field label="Email"><input className="input" type="email" value={form.email} onChange={set('email')} /></Field>
            <Field label="Role">
              <select className="input" value={form.role} onChange={set('role')}>
                {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <Field label="Department"><input className="input" value={form.department} onChange={set('department')} /></Field>
            <Field label="Position"><input className="input" value={form.position} onChange={set('position')} /></Field>
            <Field label={form.id ? 'New Password' : 'Password'} hint={form.id ? 'Leave blank to keep the current password.' : ''}>
              <input className="input" type="password" value={form.password} onChange={set('password')} required={!form.id} />
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={form.is_active} onChange={set('is_active')} disabled={form.id === me.id} /> Active
            </label>
          </form>
        )}
      </Modal>
    </>
  )
}
