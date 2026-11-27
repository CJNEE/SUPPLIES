import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import SignatureCanvas from 'react-signature-canvas'
import api, { errorMessage } from '../../api'
import { useAuth } from '../../auth'
import RequestDetail from '../../components/RequestDetail'
import { Alert, Badge, Empty, Field, fmtDate, Loading, PageHeader } from '../../components/ui'

const ID_TYPES = ['School / Employee ID', 'Government-issued ID', "Driver's License", 'Passport', 'Other']

export default function Release() {
  const { id } = useParams()
  return id ? <ReleaseForm id={id} /> : <ReleaseQueue />
}

function ReleaseQueue() {
  const [list, setList] = useState(null)
  const navigate = useNavigate()
  useEffect(() => {
    api.get('/requests/', { params: { status: 'Approved' } }).then((r) => setList(r.data))
  }, [])
  return (
    <>
      <PageHeader title="Release Verification & Signatures" subtitle="Approved requests waiting to be released. Select one to verify and release." />
      <div className="card">
        {!list ? <Loading /> : list.length === 0 ? <Empty>No approved requests waiting for release.</Empty> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Request No.</th><th>Date</th><th>Requester</th><th>Department</th><th className="text-right">Items</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id} className="cursor-pointer" onClick={() => navigate(`/manage/release/${r.id}`)}>
                    <td className="font-mono text-xs font-semibold">{r.request_no}</td>
                    <td className="text-slate-500">{fmtDate(r.request_date)}</td>
                    <td className="font-medium">{r.requester_name}</td>
                    <td>{r.department}</td>
                    <td className="text-right">{r.item_count}</td>
                    <td><Badge value={r.status} /></td>
                    <td className="text-right"><span className="btn-success py-1 text-xs">Verify &amp; Release</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}

function SignaturePad({ label, padRef, onChange }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="label mb-0">{label}</span>
        <button type="button" className="text-xs font-medium text-accent-600 hover:underline" onClick={() => { padRef.current?.clear(); onChange() }}>
          Clear
        </button>
      </div>
      <div className="overflow-hidden rounded-md border-2 border-dashed border-slate-300 bg-white">
        <SignatureCanvas
          ref={padRef}
          penColor="#1e3a8a"
          onEnd={onChange}
          canvasProps={{ className: 'h-40 w-full touch-none', style: { width: '100%', height: '160px' } }}
        />
      </div>
      <div className="mt-1 text-xs text-slate-400">Sign inside the box using mouse, touchpad or touchscreen.</div>
    </div>
  )
}

function ReleaseForm({ id }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [req, setReq] = useState(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ id_type_presented: ID_TYPES[0], id_number: '', recipient_matches: false })
  const [qty, setQty] = useState({})
  const [sigs, setSigs] = useState({ requester: false, releasing: false })
  const [busy, setBusy] = useState(false)
  const requesterPad = useRef(null)
  const releasingPad = useRef(null)

  useEffect(() => {
    api.get(`/requests/${id}/`).then((r) => {
      setReq(r.data)
      const init = {}
      r.data.items.forEach((li) => { init[li.id] = Math.min(li.requested_quantity, li.available_quantity) })
      setQty(init)
    }).catch((e) => setError(errorMessage(e)))
  }, [id])

  const updateSigs = () =>
    setSigs({ requester: !requesterPad.current?.isEmpty(), releasing: !releasingPad.current?.isEmpty() })

  async function markForRelease() {
    try {
      const { data } = await api.post(`/requests/${id}/for-release/`)
      setReq(data)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  async function confirm(e) {
    e.preventDefault()
    setError('')
    const problems = []
    if (!form.id_number.trim()) problems.push('Enter the ID number presented.')
    if (!form.recipient_matches) problems.push('Confirm that the recipient matches the request.')
    // Check the pads directly (they clear themselves if the window is resized).
    updateSigs()
    if (requesterPad.current?.isEmpty()) problems.push('Requester signature is required.')
    if (releasingPad.current?.isEmpty()) problems.push('Releasing personnel signature is required.')
    if (problems.length) return setError(problems.join(' '))

    setBusy(true)
    try {
      const { data } = await api.post(`/requests/${id}/release/`, {
        ...form,
        requester_signature: requesterPad.current.toDataURL('image/png'),
        releasing_signature: releasingPad.current.toDataURL('image/png'),
        items: req.items.map((li) => ({ id: li.id, released_quantity: Number(qty[li.id]) })),
      })
      setReq(data)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (!req) return error ? <Alert>{error}</Alert> : <Loading />

  if (req.status === 'Released') {
    return (
      <>
        <PageHeader title="Release Complete" subtitle="Stock has been deducted and OUT transactions recorded.">
          <Link to="/manage/release" className="btn-secondary">Back to queue</Link>
          <Link to="/manage/transactions" className="btn-primary">View transactions</Link>
        </PageHeader>
        <Alert type="success">{req.request_no} was released successfully.</Alert>
        <div className="card p-5"><RequestDetail req={req} /></div>
      </>
    )
  }

  const releasable = ['Approved', 'For Verification and Release'].includes(req.status)

  return (
    <>
      <PageHeader title="Release Verification & Signatures" subtitle={`${req.request_no} · ${req.requester_name}`}>
        <button className="btn-secondary" onClick={() => navigate('/manage/release')}>Back</button>
        {req.status === 'Approved' && <button className="btn-secondary" onClick={markForRelease}>Mark For Verification and Release</button>}
      </PageHeader>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {!releasable && <Alert>This request is <b>{req.status}</b> and cannot be released. Only approved requests can be released.</Alert>}

      <form onSubmit={confirm} className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card p-5">
            <h2 className="mb-3 font-semibold text-slate-900">1. Requester Details</h2>
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <Row label="Request No." value={<span className="font-mono">{req.request_no}</span>} />
              <Row label="Status" value={<Badge value={req.status} />} />
              <Row label="Requester" value={req.requester_name} />
              <Row label="Position" value={req.requester_position || '—'} />
              <Row label="Department" value={req.department} />
              <Row label="Email" value={req.requester_email || '—'} />
              <div className="sm:col-span-2"><Row label="Purpose" value={req.purpose} /></div>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 font-semibold text-slate-900">2. Identity Verification</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ID Type Presented">
                <select className="input" value={form.id_type_presented} onChange={(e) => setForm({ ...form, id_type_presented: e.target.value })}>
                  {ID_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="ID Number">
                <input className="input" value={form.id_number} onChange={(e) => setForm({ ...form, id_number: e.target.value })} required />
              </Field>
            </div>
            <label className="mt-4 flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-indigo-600" checked={form.recipient_matches} onChange={(e) => setForm({ ...form, recipient_matches: e.target.checked })} />
              <span>I verified that the person receiving the supplies matches the requester <b>{req.requester_name}</b> ({req.department}).</span>
            </label>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 font-semibold text-slate-900">3. Actual Released Quantity</h2>
            <div className="overflow-x-auto rounded-md border border-slate-200">
              <table className="table">
                <thead><tr><th>Item</th><th className="text-right">Requested</th><th className="text-right">Available</th><th className="w-36 text-right">Release Qty</th></tr></thead>
                <tbody>
                  {req.items.map((li) => {
                    const max = Math.min(li.requested_quantity, li.available_quantity)
                    return (
                      <tr key={li.id}>
                        <td><div className="font-medium">{li.item_name}</div><div className="text-xs text-slate-500">{li.unit}</div></td>
                        <td className="text-right">{li.requested_quantity}</td>
                        <td className={`text-right ${li.available_quantity < li.requested_quantity ? 'font-semibold text-red-600' : ''}`}>{li.available_quantity}</td>
                        <td className="text-right">
                          <input
                            type="number" min="0" max={max} required
                            className="input w-24 text-right"
                            value={qty[li.id] ?? ''}
                            onChange={(e) => {
                              const v = e.target.value === '' ? '' : Math.max(0, Math.min(max, Number(e.target.value)))
                              setQty({ ...qty, [li.id]: v })
                            }}
                          />
                          <div className="mt-0.5 text-xs text-slate-400">max {max}</div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 font-semibold text-slate-900">4. Signatures</h2>
            <div className="grid gap-5 md:grid-cols-2">
              <SignaturePad label={`Requester — ${req.requester_name}`} padRef={requesterPad} onChange={updateSigs} />
              <SignaturePad label={`Releasing Personnel — ${user.name || user.username}`} padRef={releasingPad} onChange={updateSigs} />
            </div>
          </section>
        </div>

        <aside className="card h-fit space-y-3 p-5 lg:sticky lg:top-20">
          <h2 className="font-semibold text-slate-900">Release Checklist</h2>
          <Check ok={!!form.id_number.trim()}>ID type and number entered</Check>
          <Check ok={form.recipient_matches}>Recipient matches request</Check>
          <Check ok={req.items.every((li) => qty[li.id] !== '' && qty[li.id] !== undefined)}>Released quantity set per item</Check>
          <Check ok={sigs.requester}>Requester signature</Check>
          <Check ok={sigs.releasing}>Releasing personnel signature</Check>
          <p className="border-t border-slate-200 pt-3 text-xs text-slate-500">
            Confirming will deduct the released quantities from stock and record Stock Out transactions. This cannot be undone.
          </p>
          <button className="btn-success w-full" disabled={busy || !releasable}>{busy ? 'Releasing…' : 'Confirm Release'}</button>
        </aside>
      </form>
    </>
  )
}

function Row({ label, value }) {
  return (
    <div>
      <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</div>
      <div className="mt-0.5">{value}</div>
    </div>
  )
}

function Check({ ok, children }) {
  return (
    <div className={`flex items-center gap-2 text-sm ${ok ? 'text-emerald-700' : 'text-slate-500'}`}>
      <span className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${ok ? 'bg-emerald-100' : 'bg-slate-100'}`}>{ok ? '✓' : '•'}</span>
      {children}
    </div>
  )
}
