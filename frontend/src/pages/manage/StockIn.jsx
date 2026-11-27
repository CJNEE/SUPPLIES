import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../../api'
import { useAuth } from '../../auth'
import { Alert, Badge, Field, PageHeader } from '../../components/ui'

const today = () => new Date().toISOString().slice(0, 10)

export default function StockIn() {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const [items, setItems] = useState([])
  const blank = () => ({
    item: params.get('item') || '',
    quantity: params.get('qty') || '',
    date: today(),
    source: '',
    receiving_personnel: user.name || user.username,
    remarks: '',
  })
  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)

  const loadItems = () => api.get('/items/').then((r) => setItems(r.data))
  useEffect(() => { loadItems() }, [])

  const selected = items.find((i) => String(i.id) === String(form.item))
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setResult(null)
    try {
      // Use the chosen date at the current time of day so ordering stays sensible.
      const now = new Date()
      const [y, m, d] = form.date.split('-').map(Number)
      const when = new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds())
      const { data } = await api.post('/stock-in/', { ...form, quantity: Number(form.quantity), date: when.toISOString() })
      setResult(data)
      setForm({ ...blank(), item: '', quantity: '' })
      loadItems()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Stock In" subtitle="Record delivered or received supplies. This increases available stock." />
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={submit} className="card space-y-4 p-5 lg:col-span-2">
          <Alert>{error}</Alert>
          {result && (
            <Alert type="success" onClose={() => setResult(null)}>
              Recorded <b>{result.reference_no}</b>: +{result.quantity} {result.unit} {result.item_name} ({result.previous_quantity} → {result.updated_quantity}).{' '}
              <Link to="/manage/transactions" className="underline">View history</Link>
            </Alert>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Item">
                <select className="input" value={form.item} onChange={set('item')} required>
                  <option value="">Select an item…</option>
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.item_code} — {i.name} (current: {i.available_quantity} {i.unit})
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label={`Quantity Received${selected ? ` (${selected.unit})` : ''}`}>
              <input className="input" type="number" min="1" value={form.quantity} onChange={set('quantity')} required />
            </Field>
            <Field label="Date Received">
              <input className="input" type="date" value={form.date} max={today()} onChange={set('date')} required />
            </Field>
            <Field label="Source / Supplier">
              <input className="input" value={form.source} onChange={set('source')} placeholder="e.g. Office Warehouse Inc." required />
            </Field>
            <Field label="Receiving Personnel">
              <input className="input" value={form.receiving_personnel} onChange={set('receiving_personnel')} required />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Remarks">
                <textarea className="input" rows="2" value={form.remarks} onChange={set('remarks')} placeholder="Delivery receipt no., condition, etc." />
              </Field>
            </div>
          </div>
          <div className="flex justify-end">
            <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Record Stock In'}</button>
          </div>
        </form>

        <div className="card h-fit p-5">
          <h3 className="mb-3 font-semibold text-slate-900">Selected Item</h3>
          {!selected ? (
            <p className="text-sm text-slate-500">Choose an item to see its current stock.</p>
          ) : (
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Item</dt><dd className="font-medium">{selected.name}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Category</dt><dd>{selected.category_name}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Current stock</dt><dd className="font-semibold">{selected.available_quantity} {selected.unit}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Reorder level</dt><dd>{selected.reorder_level}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Status</dt><dd><Badge value={selected.status} /></dd></div>
              {form.quantity > 0 && (
                <div className="flex justify-between border-t border-slate-200 pt-2">
                  <dt className="text-slate-500">After stock in</dt>
                  <dd className="font-semibold text-emerald-700">{selected.available_quantity + Number(form.quantity)} {selected.unit}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </div>
    </>
  )
}
