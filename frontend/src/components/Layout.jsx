import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import Icon from './Icon'

const MANAGER_NAV = [
  { section: 'Overview' },
  { to: '/manage/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { section: 'Inventory' },
  { to: '/manage/inventory', label: 'Inventory Management', icon: 'box' },
  { to: '/manage/stock-in', label: 'Stock In', icon: 'arrowDown' },
  { to: '/manage/reorder', label: 'Reorder Management', icon: 'refresh' },
  { section: 'Requests' },
  { to: '/manage/requests', label: 'Supplies Requests', icon: 'inbox' },
  { to: '/manage/release', label: 'Release Verification', icon: 'pen' },
  { to: '/manage/transactions', label: 'Transaction History', icon: 'clock' },
  { section: 'System' },
  { to: '/manage/users', label: 'User Management', icon: 'users', adminOnly: true },
  { to: '/manage/reports', label: 'Reports', icon: 'chart' },
  { to: '/manage/settings', label: 'Settings', icon: 'cog', adminOnly: true },
]

const FACULTY_NAV = [
  { section: 'Overview' },
  { to: '/faculty/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { section: 'Supplies' },
  { to: '/faculty/supplies', label: 'Available Supplies', icon: 'box' },
  { to: '/faculty/new-request', label: 'Send Supplies Request', icon: 'plus' },
  { to: '/faculty/requests', label: 'My Requests', icon: 'doc' },
  { to: '/faculty/history', label: 'Request History', icon: 'clock' },
  { section: 'Account' },
  { to: '/faculty/profile', label: 'My Profile', icon: 'user' },
]

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const isManager = user.role !== 'faculty'
  const nav = (isManager ? MANAGER_NAV : FACULTY_NAV).filter((n) => !n.adminOnly || user.role === 'admin')

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  const portal = { admin: 'Administrator Portal', custodian: 'Custodian Portal', faculty: 'Faculty / Staff Portal' }[user.role]

  return (
    <div className="min-h-screen lg:flex">
      {open && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setOpen(false)} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-900 text-slate-300 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent-600 text-white">
            <Icon name="box" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold text-white">Supply & Inventory</div>
            <div className="text-[11px] text-slate-400">{portal}</div>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-3">
          {nav.map((n, i) =>
            n.section ? (
              <div key={i} className="mt-4 mb-1 px-3 text-[10px] font-semibold tracking-widest text-slate-500 uppercase first:mt-0">
                {n.section}
              </div>
            ) : (
              <NavLink
                key={n.to}
                to={n.to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `mb-0.5 flex items-center gap-3 rounded-md px-3 py-2 text-sm ${
                    isActive ? 'bg-accent-600 font-medium text-white' : 'hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon name={n.icon} className="h-[18px] w-[18px]" />
                {n.label}
              </NavLink>
            ),
          )}
        </nav>
        <button onClick={handleLogout} className="m-3 flex items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-slate-800 hover:text-white">
          <Icon name="logout" className="h-[18px] w-[18px]" /> Logout
        </button>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button className="text-slate-600 lg:hidden" onClick={() => setOpen(true)}>
              <Icon name="menu" />
            </button>
            <span className="hidden font-semibold text-slate-800 sm:block">Departmental Supply &amp; Inventory Manager</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right leading-tight">
              <div className="text-sm font-semibold text-slate-800">{user.name || user.username}</div>
              <div className="text-xs text-slate-500">
                {user.role_display}
                {user.department ? ` · ${user.department}` : ''}
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-100 text-sm font-bold text-accent-700">
              {(user.name || user.username).split(' ').map((p) => p[0]).slice(0, 2).join('')}
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
