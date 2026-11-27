import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../../api'
import Icon from '../../components/Icon'
import { Alert, Badge, Empty, Field, Loading, Modal, PageHeader } from '../../components/ui'

const EMPTY = { item_code: '', name: '', category: '', description: '', unit: 'pieces', available_quantity: 0, reorder_level: 0 }
const UNITS = ['pieces', 'reams', 'boxes', 'pads', 'bottles', 'rolls', 'packs', 'sets', 'cartridges']

export default function Inventory() {
  const [params, setParams] = useSearchParams()
  const [items, setItems] = useState(null)
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState(null) // null = closed
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const category = params.get('category') || ''
  const status = params.get('status') || ''

  const setFilter = (k, v) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: true })
  }

  const load = useCallback(() => {
    api
      .get('/items/', { params: { search: search || undefined, category: category || undefined, status: status || undefined } })
      .then((r) => setItems(r.data))
      .catch((e) => setError(errorMessage(e)))
  }, [search, category, status])

  useEffect(() => {
    const t = setTimeout(load, 250)
    return () => clearTimeout(t)
  }, [load])

  useEffect(() => {
    api.get('/categories/').then((r) => setCategories(r.data))
  }, [])

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      if (form.id) {
        const { available_quantity: _q, ...rest } = form
        await api.patch(`/items/${form.id}/`, rest)
        setNotice(`Updated ${form.name}.`)
      } else {
        await api.post('/items/', form)
        setNotice(`Added ${form.name}.`)
      }
      setForm(null)
      load()
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  return (
    <>
      <PageHeader title="Inventory Management" subtitle="All supplies, quantities and stock status">
        <Link to="/manage/stock-in" className="btn-secondary">
          <Icon name="arrowDown" className="h-4 w-4" /> Stock In
        </Link>
        <button className="btn-primary" onClick={() => { setFormError(''); setForm({ ...EMPTY, category: categories[0]?.id || '' }) }}>
          <Icon name="plus" className="h-4 w-4" /> Add Item
        </button>
      </PageHeader>
      <Alert>{error}</Alert>
      <Alert type="success" onClose={() => setNotice('')}>{notice}</Alert>

      <div className="card">
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
          <input className="input max-w-xs" placeholder="Search code, name, description…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="input w-auto" value={category} onChange={(e) => setFilter('category', e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="input w-auto" value={status} onChange={(e) => setFilter('status', e.target.value)}>
            <option value="">All statuses</option>
            <option>In Stock</option>
            <option>Low Stock</option>
            <option>Out of Stock</option>
          </select>
        </div>
        {!items ? <Loading /> : items.length === 0 ? <Empty /> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Item Code</th><th>Item Name</th><th>Category</th><th className="text-right">Available</th>
                  <th>Unit</th><th className="text-right">Reorder Level</th><th>Status</th><th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td className="font-mono text-xs">{i.item_code}</td>
                    <td>
                      <div className="font-medium text-slate-900">{i.name}</div>
                      <div className="text-xs text-slate-500">{i.description}</div>
                    </td>
                    <td>{i.category_name}</td>
                    <td className="text-right font-semibold">{i.available_quantity}</td>
                    <td className="text-slate-500">{i.unit}</td>
                    <td className="text-right text-slate-500">{i.reorder_level}</td>
                    <td><Badge value={i.status} /></td>
                    <td className="text-right">
                      <button className="text-sm font-medium text-accent-600 hover:underline" onClick={() => { setFormError(''); setForm({ ...i }) }}>
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={!!form}
        title={form?.id ? `Edit Item — ${form.item_code}` : 'Add Inventory Item'}
        onClose={() => setForm(null)}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn-primary" form="item-form" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </>
        }
      >
        {form && (
          <form id="item-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Alert>{formError}</Alert></div>
            <Field label="Item Code"><input className="input" value={form.item_code} onChange={set('item_code')} required /></Field>
            <Field label="Item Name"><input className="input" value={form.name} onChange={set('name')} required /></Field>
            <Field label="Category">
              <select className="input" value={form.category} onChange={set('category')} required>
                <option value="">Select…</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Unit">
              <input className="input" list="units" value={form.unit} onChange={set('unit')} required />
              <datalist id="units">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
            </Field>
            <Field
              label={form.id ? 'Available Quantity' : 'Initial Quantity'}
              hint={form.id ? 'Change quantities through Stock In or Release so every movement is recorded.' : 'Recorded as an opening-balance Stock In transaction.'}
            >
              <input className="input" type="number" min="0" value={form.available_quantity} onChange={set('available_quantity')} disabled={!!form.id} />
            </Field>
            <Field label="Reorder Level" hint="Low Stock when quantity ≤ this value.">
              <input className="input" type="number" min="0" value={form.reorder_level} onChange={set('reorder_level')} required />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Description"><textarea className="input" rows="2" value={form.description} onChange={set('description')} /></Field>
            </div>
          </form>
        )}
      </Modal>
    </>
  )
}
