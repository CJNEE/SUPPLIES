import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api'
import { Badge, Empty, Loading, PageHeader } from '../../components/ui'

export default function Reorder() {
  const [rows, setRows] = useState(null)
  useEffect(() => {
    api.get('/items/reorder/').then((r) => setRows(r.data))
  }, [])

  return (
    <>
      <PageHeader title="Reorder Management" subtitle="Low- and out-of-stock items. Suggested quantity = reorder level × 2 − current stock." />
      <div className="card">
        {!rows ? <Loading /> : rows.length === 0 ? <Empty>All items are above their reorder level.</Empty> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>Item Code</th><th>Item</th><th>Category</th><th className="text-right">Current</th><th className="text-right">Reorder Level</th><th className="text-right">Suggested Order</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id}>
                    <td className="font-mono text-xs">{i.item_code}</td>
                    <td className="font-medium">{i.name}</td>
                    <td>{i.category_name}</td>
                    <td className="text-right font-semibold">{i.available_quantity} {i.unit}</td>
                    <td className="text-right text-slate-500">{i.reorder_level}</td>
                    <td className="text-right font-semibold text-accent-700">{i.suggested_reorder_quantity} {i.unit}</td>
                    <td><Badge value={i.status} /></td>
                    <td className="text-right">
                      <Link to={`/manage/stock-in?item=${i.id}&qty=${i.suggested_reorder_quantity}`} className="text-sm font-medium text-accent-600 hover:underline">
                        Record Stock In
                      </Link>
                    </td>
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
