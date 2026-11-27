import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../../api'
import Icon from '../../components/Icon'
import { Alert, Badge, fmtDateTime, Loading, PageHeader } from '../../components/ui'

const CARDS = [
  { key: 'total_items', label: 'Total Items', icon: 'box', to: '/manage/inventory', tone: 'bg-accent-50 text-accent-600' },
  { key: 'total_stock', label: 'Total Available Stock', icon: 'chart', to: '/manage/inventory', tone: 'bg-slate-100 text-slate-600' },
  { key: 'low_stock', label: 'Low-Stock Items', icon: 'warn', to: '/manage/inventory?status=Low Stock', tone: 'bg-amber-50 text-amber-600' },
  { key: 'out_of_stock', label: 'Out-of-Stock Items', icon: 'warn', to: '/manage/inventory?status=Out of Stock', tone: 'bg-red-50 text-red-600' },
  { key: 'pending_requests', label: 'Pending Requests', icon: 'inbox', to: '/manage/requests?tab=Pending', tone: 'bg-amber-50 text-amber-600' },
  { key: 'approved_requests', label: 'Approved (Not Yet Released)', icon: 'check', to: '/manage/release', tone: 'bg-blue-50 text-blue-600' },
]

export default function ManagerDashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/dashboard/').then((r) => setData(r.data)).catch((e) => setError(errorMessage(e)))
  }, [])

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Overview of departmental supplies and requests" />
      <Alert>{error}</Alert>
      {!data ? (
        <Loading />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {CARDS.map((c) => (
              <Link key={c.key} to={c.to} className="card group flex items-center gap-4 p-5 transition hover:border-accent-500 hover:shadow-md">
                <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${c.tone}`}>
                  <Icon name={c.icon} className="h-6 w-6" />
                </div>
                <div className="flex-1">
                  <div className="text-sm text-slate-500">{c.label}</div>
                  <div className="text-2xl font-bold text-slate-900">{data[c.key].toLocaleString()}</div>
                </div>
                <span className="text-slate-300 group-hover:text-accent-600">→</span>
              </Link>
            ))}
          </div>

          <div className="card mt-6">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <h2 className="font-semibold text-slate-900">Recent Transactions</h2>
              <Link to="/manage/transactions" className="text-sm font-medium text-accent-600 hover:underline">
                View all
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th><th>Reference</th><th>Item</th><th>Type</th><th className="text-right">Qty</th>
                    <th className="text-right">Prev → New</th><th>Source / Recipient</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_transactions.map((t) => (
                    <tr key={t.id}>
                      <td className="whitespace-nowrap text-slate-500">{fmtDateTime(t.date)}</td>
                      <td className="font-mono text-xs">{t.reference_no}</td>
                      <td className="font-medium">{t.item_name}</td>
                      <td><Badge value={t.type} label={t.type === 'IN' ? 'Stock In' : 'Stock Out'} /></td>
                      <td className="text-right font-semibold">{t.quantity}</td>
                      <td className="text-right whitespace-nowrap text-slate-500">{t.previous_quantity} → {t.updated_quantity}</td>
                      <td className="text-slate-600">{t.source_or_recipient}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  )
}
