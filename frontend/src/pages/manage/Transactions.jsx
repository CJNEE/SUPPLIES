import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../api'
import { Alert, Badge, Empty, fmtDateTime, Loading, PageHeader } from '../../components/ui'

export default function Transactions() {
  const [rows, setRows] = useState(null)
  const [f, setF] = useState({ search: '', type: '', date_from: '', date_to: '' })
  const [error, setError] = useState('')

  useEffect(() => {
    const t = setTimeout(() => {
      const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v))
      api.get('/transactions/', { params }).then((r) => setRows(r.data)).catch((e) => setError(errorMessage(e)))
    }, 250)
    return () => clearTimeout(t)
  }, [f])

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const totals = (rows || []).reduce((a, r) => ({ ...a, [r.type]: (a[r.type] || 0) + r.quantity }), {})

  return (
    <>
      <PageHeader title="Transaction History" subtitle="Every Stock In and Stock Out movement with previous and updated quantity" />
      <Alert>{error}</Alert>
      <div className="card">
        <div className="flex flex-wrap items-end gap-3 border-b border-slate-200 p-4">
          <label><span className="label">Search</span>
            <input className="input w-64" placeholder="Ref no., item, request no., supplier…" value={f.search} onChange={set('search')} />
          </label>
          <label><span className="label">Type</span>
            <select className="input w-auto" value={f.type} onChange={set('type')}>
              <option value="">All types</option>
              <option value="IN">Stock In</option>
              <option value="OUT">Stock Out</option>
            </select>
          </label>
          <label><span className="label">From</span><input type="date" className="input w-auto" value={f.date_from} onChange={set('date_from')} /></label>
          <label><span className="label">To</span><input type="date" className="input w-auto" value={f.date_to} onChange={set('date_to')} /></label>
          {(f.search || f.type || f.date_from || f.date_to) && (
            <button className="btn-secondary" onClick={() => setF({ search: '', type: '', date_from: '', date_to: '' })}>Clear</button>
          )}
          {rows && (
            <div className="ml-auto text-right text-xs text-slate-500">
              {rows.length} record(s) · <span className="text-emerald-700">IN {totals.IN || 0}</span> · <span className="text-rose-700">OUT {totals.OUT || 0}</span>
            </div>
          )}
        </div>
        {!rows ? <Loading /> : rows.length === 0 ? <Empty /> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th><th>Reference No.</th><th>Item</th><th>Type</th><th className="text-right">Qty</th>
                  <th className="text-right">Previous</th><th className="text-right">Updated</th><th>Source / Recipient</th>
                  <th>Responsible</th><th>Request</th><th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id}>
                    <td className="whitespace-nowrap text-slate-500">{fmtDateTime(t.date)}</td>
                    <td className="font-mono text-xs">{t.reference_no}</td>
                    <td className="font-medium">{t.item_name}</td>
                    <td><Badge value={t.type} label={t.type === 'IN' ? 'Stock In' : 'Stock Out'} /></td>
                    <td className={`text-right font-semibold ${t.type === 'IN' ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {t.type === 'IN' ? '+' : '−'}{t.quantity}
                    </td>
                    <td className="text-right text-slate-500">{t.previous_quantity}</td>
                    <td className="text-right">{t.updated_quantity}</td>
                    <td className="text-slate-600">{t.source_or_recipient}</td>
                    <td className="text-slate-600">{t.responsible_person_name}</td>
                    <td className="font-mono text-xs">{t.related_request_no || '—'}</td>
                    <td className="max-w-[14rem] truncate text-xs text-slate-500" title={t.remarks}>{t.remarks}</td>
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
