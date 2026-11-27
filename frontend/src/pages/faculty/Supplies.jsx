import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api'
import { availabilityLabel, Badge, Empty, Loading, PageHeader } from '../../components/ui'

export default function Supplies() {
  const [items, setItems] = useState(null)
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')

  useEffect(() => {
    api.get('/categories/').then((r) => setCategories(r.data))
  }, [])
  useEffect(() => {
    const t = setTimeout(() => {
      api.get('/items/', { params: { search: search || undefined, category: category || undefined } }).then((r) => setItems(r.data))
    }, 250)
    return () => clearTimeout(t)
  }, [search, category])

  return (
    <>
      <PageHeader title="Available Supplies" subtitle="Current supply availability (read-only)">
        <Link to="/faculty/new-request" className="btn-primary">Request Supplies</Link>
      </PageHeader>
      <div className="card">
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
          <input className="input max-w-xs" placeholder="Search supplies…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="input w-auto" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        {!items ? <Loading /> : items.length === 0 ? <Empty /> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Item</th><th>Category</th><th>Description</th><th className="text-right">Available</th><th>Availability</th></tr></thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td className="font-medium">{i.name}</td>
                    <td>{i.category_name}</td>
                    <td className="text-slate-500">{i.description}</td>
                    <td className="text-right font-semibold">{i.available_quantity} {i.unit}</td>
                    <td><Badge value={availabilityLabel(i.status)} /></td>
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
