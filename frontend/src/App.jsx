import { Navigate, Route, Routes } from 'react-router-dom'
import { homeFor, isManager, useAuth } from './auth'
import Layout from './components/Layout'
import Login from './pages/Login'
import Placeholder from './pages/Placeholder'
import ManagerDashboard from './pages/manage/Dashboard'
import Inventory from './pages/manage/Inventory'
import Release from './pages/manage/Release'
import Reorder from './pages/manage/Reorder'
import Requests from './pages/manage/Requests'
import StockIn from './pages/manage/StockIn'
import Transactions from './pages/manage/Transactions'
import Users from './pages/manage/Users'
import FacultyDashboard from './pages/faculty/Dashboard'
import MyRequests from './pages/faculty/MyRequests'
import NewRequest from './pages/faculty/NewRequest'
import Profile from './pages/faculty/Profile'
import Supplies from './pages/faculty/Supplies'

/** Only lets a user in if their role is allowed; otherwise sends them to their own home. */
function RequireRole({ allow }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (!allow(user)) return <Navigate to={homeFor(user)} replace />
  return <Layout />
}

export default function App() {
  const { user } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={homeFor(user)} replace /> : <Login />} />

      <Route path="/manage" element={<RequireRole allow={isManager} />}>
        <Route path="dashboard" element={<ManagerDashboard />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="stock-in" element={<StockIn />} />
        <Route path="reorder" element={<Reorder />} />
        <Route path="requests" element={<Requests />} />
        <Route path="requests/:id" element={<Requests />} />
        <Route path="release" element={<Release />} />
        <Route path="release/:id" element={<Release />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="reports" element={<Placeholder title="Reports" />} />
        <Route path="profile" element={<Profile />} />
      </Route>

      <Route path="/manage" element={<RequireRole allow={(u) => u.role === 'admin'} />}>
        <Route path="users" element={<Users />} />
        <Route path="settings" element={<Placeholder title="Settings" />} />
      </Route>

      <Route path="/faculty" element={<RequireRole allow={(u) => u.role === 'faculty'} />}>
        <Route path="dashboard" element={<FacultyDashboard />} />
        <Route path="supplies" element={<Supplies />} />
        <Route path="new-request" element={<NewRequest />} />
        <Route path="requests" element={<MyRequests />} />
        <Route path="history" element={<MyRequests history />} />
        <Route path="profile" element={<Profile />} />
      </Route>

      <Route path="*" element={<Navigate to={user ? homeFor(user) : '/login'} replace />} />
    </Routes>
  )
}
