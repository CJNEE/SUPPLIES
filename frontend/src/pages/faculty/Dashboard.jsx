import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api'
import { useAuth } from '../../auth'
import Icon from '../../components/Icon'
import { Badge, Empty, fmtDate, fmtDateTime, Loading, PageHeader } from '../../components/ui'

const CARDS = [
  ['total', 'Total Requests', 'bg-accent-50 text-accent-600', 'doc'],
  ['pending', 'Pending', 'bg-amber-50 text-amber-600', 'clock'],
  ['approved', 'Approved', 'bg-blue-50 text-blue-600', 'check'],
  ['rejected', 'Rejected', 'bg-red-50 text-red-600', 'warn'],
  ['released', 'Released', 'bg-emerald-50 text-emerald-600', 'box'],
]

export default function FacultyDashboard() {
  const { user } = useAuth()
  const [d, setD] = useState(null)
  useEffect(() => {
    api.get('/dashboard/').then((r) => setD(r.data))
  }, [])

  return (
    <>
      <PageHeader title={`Welcome, ${user.name || user.username}`} subtitle={user.department}>
        <Link to="/faculty/new-request" className="btn-primary"><Icon name="plus" className="h-4 w-4" /> New Supplies Request</Link>
      </PageHeader>
      {!d ? <Loading /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-5">
            {CARDS.map(([k, label, tone, icon]) => (
              <Link key={k} to="/faculty/requests" className="card flex items-center gap-3 p-4 hover:border-accent-500">
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${tone}`}><Icon name={icon} /></div>
                <div>
                  <div className="text-xs text-slate-500">{label}</div>
                  <div className="text-2xl font-bold">{d[k]}</div>
                </div>
              </Link>
            ))}
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="card">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                <h2 className="font-semibold">Recent Requests</h2>
                <Link to="/faculty/requests" className="text-sm font-medium text-accent-600 hover:underline">View all</Link>
              </div>
              {d.recent_requests.length === 0 ? <Empty>No requests yet.</Empty> : (
                <ul className="divide-y divide-slate-100">
                  {d.recent_requests.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-semibold">{r.request_no}</div>
                        <div className="truncate text-slate-600">{r.purpose}</div>
                        <div className="text-xs text-slate-400">{fmtDate(r.request_date)}</div>
                      </div>
                      <Badge value={r.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="card">
              <div className="border-b border-slate-200 px-5 py-3"><h2 className="font-semibold">Recent Activity</h2></div>
              {d.recent_activity.length === 0 ? <Empty>No activity yet.</Empty> : (
                <ul className="divide-y divide-slate-100">
                  {d.recent_activity.map((a) => (
                    <li key={a.id} className="px-5 py-3 text-sm">
                      <div className="font-medium">{a.action}</div>
                      <div className="text-slate-600">{a.details}</div>
                      <div className="text-xs text-slate-400">{fmtDateTime(a.timestamp)}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </>
  )
}
