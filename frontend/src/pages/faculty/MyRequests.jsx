import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api'
import RequestDetail from '../../components/RequestDetail'
import { Badge, Empty, fmtDate, Loading, Modal, PageHeader, Tabs } from '../../components/ui'

const TABS = ['All', 'Pending', 'Approved', 'Rejected', 'Released']

/** history=true → "Request History": only completed (Released / Rejected) requests. */
export default function MyRequests({ history = false }) {
  const [rows, setRows] = useState(null)
  const [tab, setTab] = useState('All')
  const [detail, setDetail] = useState(null)

  useEffect(() => {
    setRows(null)
    api.get('/requests/', { params: { status: tab === 'All' ? undefined : tab } }).then((r) => setRows(r.data))
  }, [tab])

  const shown = history ? (rows || []).filter((r) => ['Released', 'Rejected'].includes(r.status)) : rows

  async function open(id) {
    const { data } = await api.get(`/requests/${id}/`)
    setDetail(data)
  }

  return (
    <>
      <PageHeader
        title={history ? 'Request History' : 'My Requests'}
        subtitle={history ? 'Your completed requests (released or rejected)' : 'Track the status of the requests you submitted'}
      >
        <Link to="/faculty/new-request" className="btn-primary">New Request</Link>
      </PageHeader>
      {!history && <Tabs tabs={TABS} value={tab} onChange={setTab} />}
      <div className="card">
        {!rows ? <Loading /> : shown.length === 0 ? <Empty>No requests here.</Empty> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Request No.</th><th>Date</th><th>Purpose</th><th className="text-right">Items</th><th>Status</th><th>Remarks / Release</th><th></th></tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className="cursor-pointer" onClick={() => open(r.id)}>
                    <td className="font-mono text-xs font-semibold">{r.request_no}</td>
                    <td className="whitespace-nowrap text-slate-500">{fmtDate(r.request_date)}</td>
                    <td className="max-w-xs truncate">{r.purpose}</td>
                    <td className="text-right">{r.item_count}</td>
                    <td><Badge value={r.status} /></td>
                    <td className="max-w-xs text-xs">
                      {r.status === 'Rejected' && <span className="text-red-700">Reason: {r.rejection_reason}</span>}
                      {r.status === 'Released' && <span className="text-emerald-700">Released {fmtDate(r.released_at)}</span>}
                      {['Approved', 'For Verification and Release'].includes(r.status) && <span className="text-blue-700">Ready for pick-up at the Supply Office</span>}
                    </td>
                    <td className="text-right text-sm font-medium text-accent-600">View</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <Modal open={!!detail} wide title={detail ? `Request ${detail.request_no}` : ''} onClose={() => setDetail(null)}
        footer={<button className="btn-secondary" onClick={() => setDetail(null)}>Close</button>}>
        {detail && <RequestDetail req={detail} showStock={false} />}
      </Modal>
    </>
  )
}
