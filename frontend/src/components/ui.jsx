import { useEffect } from 'react'

const BADGE = {
  'In Stock': 'bg-emerald-100 text-emerald-800 ring-emerald-600/20',
  Released: 'bg-emerald-100 text-emerald-800 ring-emerald-600/20',
  'Low Stock': 'bg-amber-100 text-amber-800 ring-amber-600/20',
  Pending: 'bg-amber-100 text-amber-800 ring-amber-600/20',
  'Under Review': 'bg-violet-100 text-violet-800 ring-violet-600/20',
  'Out of Stock': 'bg-red-100 text-red-800 ring-red-600/20',
  Rejected: 'bg-red-100 text-red-800 ring-red-600/20',
  Approved: 'bg-blue-100 text-blue-800 ring-blue-600/20',
  'For Verification and Release': 'bg-sky-100 text-sky-800 ring-sky-600/20',
  IN: 'bg-emerald-100 text-emerald-800 ring-emerald-600/20',
  OUT: 'bg-rose-100 text-rose-800 ring-rose-600/20',
  Available: 'bg-emerald-100 text-emerald-800 ring-emerald-600/20',
  Limited: 'bg-amber-100 text-amber-800 ring-amber-600/20',
  Unavailable: 'bg-red-100 text-red-800 ring-red-600/20',
}

export function Badge({ value, label }) {
  const cls = BADGE[value] || 'bg-slate-100 text-slate-700 ring-slate-500/20'
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${cls}`}>
      {label || value}
    </span>
  )
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}

export function Alert({ type = 'error', children, onClose }) {
  if (!children) return null
  const cls =
    type === 'error'
      ? 'border-red-200 bg-red-50 text-red-800'
      : type === 'success'
        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
        : 'border-sky-200 bg-sky-50 text-sky-800'
  return (
    <div className={`mb-4 flex items-start justify-between gap-3 rounded-md border px-4 py-3 text-sm ${cls}`}>
      <div>{children}</div>
      {onClose && (
        <button onClick={onClose} className="font-bold opacity-60 hover:opacity-100">
          ×
        </button>
      )}
    </div>
  )
}

export function Modal({ open, title, onClose, children, footer, wide }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 pt-16" onMouseDown={onClose}>
      <div className={`card w-full ${wide ? 'max-w-3xl' : 'max-w-lg'}`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 className="font-semibold text-slate-900">{title}</h2>
          <button onClick={onClose} className="text-xl leading-none text-slate-400 hover:text-slate-700">
            ×
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Loading() {
  return <div className="py-10 text-center text-sm text-slate-500">Loading…</div>
}

export function Empty({ children = 'No records found.' }) {
  return <div className="py-10 text-center text-sm text-slate-500">{children}</div>
}

export function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="mb-4 flex flex-wrap gap-1 border-b border-slate-200">
      {tabs.map((t) => (
        <button
          key={t}
          onClick={() => onChange(t)}
          className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
            value === t ? 'border-accent-600 text-accent-700' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  )
}

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'
export const fmtDateTime = (d) =>
  d
    ? new Date(d).toLocaleString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '—'

/** Display status for requests: "For Verification and Release" is shown as such, others as-is. */
export function availabilityLabel(status) {
  return { 'In Stock': 'Available', 'Low Stock': 'Limited', 'Out of Stock': 'Unavailable' }[status] || status
}
