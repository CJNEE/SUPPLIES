import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../../api'
import RequestDetail from '../../components/RequestDetail'
import { Alert, Badge, Empty, fmtDate, Loading, Modal, PageHeader, Tabs } from '../../components/ui'

const TABS = ['All', 'Pending', 'Approved', 'Rejected', 'Released']

export default function Requests() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'All'
  const [list, setList] = useState(null)
  const [search, setSearch] = useState('')
  const [detail, setDetail] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [rejectOpen, setRejectOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    api
      .get('/requests/', { params: { status: tab === 'All' ? undefined : tab, search: search || undefined } })
      .then((r) => setList(r.data))
      .catch((e) => setError(errorMessage(e)))
  }, [tab, search])

  useEffect(() => {
    const t = setTimeout(load, 250)
    return () => clearTimeout(t)
  }, [load])

  useEffect(() => {
    if (!id) return setDetail(null)
    api.get(`/requests/${id}/`).then((r) => setDetail(r.data)).catch((e) => setError(errorMessage(e)))
  }, [id])

  const close = () => navigate(`/manage/requests${tab !== 'All' ? `?tab=${tab}` : ''}`)
  const open = (rid) => navigate(`/manage/requests/${rid}${tab !== 'All' ? `?tab=${tab}` : ''}`)

  async function act(action, body) {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(`/requests/${detail.id}/${action}/`, body)
      setDetail(data)
      setNotice(`${data.request_no} is now ${data.status}.`)
      setRejectOpen(false)
      setReason('')
      load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const canDecide = detail && ['Pending', 'Under Review'].includes(detail.status)
  const canRelease = detail && ['Approved', 'For Verification and Release'].includes(detail.status)

  return (
    <>
      <PageHeader title="Supplies Requests" subtitle="Review, approve or reject requests from faculty and staff" />
      <Alert type="success" onClose={() => setNotice('')}>{notice}</Alert>
      {!detail && <Alert onClose={() => setError('')}>{error}</Alert>}

      <Tabs tabs={TABS} value={tab} onChange={(t) => setParams(t === 'All' ? {} : { tab: t })} />
      <div className="card">
        <div className="border-b border-slate-200 p-4">
          <input className="input max-w-sm" placeholder="Search request no., requester, department, purpose…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {!list ? <Loading /> : list.length === 0 ? <Empty>No requests in this tab.</Empty> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>Request No.</th><th>Date</th><th>Requester</th><th>Department</th><th>Purpose</th><th className="text-right">Items</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id} className="cursor-pointer" onClick={() => open(r.id)}>
                    <td className="font-mono text-xs font-semibold">{r.request_no}</td>
                    <td className="whitespace-nowrap text-slate-500">{fmtDate(r.request_date)}</td>
                    <td className="font-medium">{r.requester_name}</td>
                    <td className="text-slate-600">{r.department}</td>
                    <td className="max-w-xs truncate text-slate-600">{r.purpose}</td>
                    <td className="text-right">{r.item_count}</td>
                    <td><Badge value={r.status} /></td>
                    <td className="text-right text-sm font-medium text-accent-600">Open</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={!!detail}
        wide
        title={detail ? `Request ${detail.request_no}` : ''}
        onClose={close}
        footer={
          detail && (
            <>
              {detail.status === 'Pending' && (
                <button className="btn-secondary" disabled={busy} onClick={() => act('review')}>Mark Under Review</button>
              )}
              {canDecide && (
                <>
                  <button className="btn-danger" disabled={busy} onClick={() => { setError(''); setRejectOpen(true) }}>Reject</button>
                  <button className="btn-primary" disabled={busy} onClick={() => act('approve')}>Approve</button>
                </>
              )}
              {canRelease && (
                <button className="btn-success" onClick={() => navigate(`/manage/release/${detail.id}`)}>Proceed to Release Verification →</button>
              )}
              {!canDecide && !canRelease && <button className="btn-secondary" onClick={close}>Close</button>}
            </>
          )
        }
      >
        {detail && (
          <>
            {!rejectOpen && <Alert onClose={() => setError('')}>{error}</Alert>}
            <p className="mb-3 text-xs text-slate-500">Approving does not deduct stock. Stock is deducted only when the release is confirmed.</p>
            <RequestDetail req={detail} />
          </>
        )}
      </Modal>

      <Modal
        open={rejectOpen}
        title="Reject Request"
        onClose={() => setRejectOpen(false)}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setRejectOpen(false)}>Cancel</button>
            <button className="btn-danger" disabled={busy || !reason.trim()} onClick={() => act('reject', { reason })}>Confirm Reject</button>
          </>
        }
      >
        <Alert onClose={() => setError('')}>{error}</Alert>
        <label className="block">
          <span className="label">Reason for rejection (required — shown to the requester)</span>
          <textarea className="input" rows="4" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
        </label>
      </Modal>
    </>
  )
}
