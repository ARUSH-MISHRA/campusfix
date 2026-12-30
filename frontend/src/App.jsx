import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import NotFound from './pages/NotFound'
import NotificationsPage from './pages/NotificationsPage'
import StudentDashboard from './pages/student/StudentDashboard'
import NewComplaint from './pages/student/NewComplaint'
import MyComplaints from './pages/student/MyComplaints'
import ComplaintDetail from './pages/student/ComplaintDetail'
import CampusFeed from './pages/student/CampusFeed'
import AdminOverview from './pages/admin/AdminOverview'
import AdminComplaints from './pages/admin/AdminComplaints'
import AdminComplaintDetail from './pages/admin/AdminComplaintDetail'
import AdminMap from './pages/admin/AdminMap'
import AdminAnalytics from './pages/admin/AdminAnalytics'
import AdminDepartments from './pages/admin/AdminDepartments'
import AdminAI from './pages/admin/AdminAI'
import AdminQR from './pages/admin/AdminQR'
import { useAuth } from './context/AuthContext'

/** Logged-in users skip the login/register pages. */
function GuestOnly({ children }) {
  const { user } = useAuth()
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/student'} replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />

      <Route
        path="/student"
        element={
          <ProtectedRoute role="student">
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<StudentDashboard />} />
        <Route path="new" element={<NewComplaint />} />
        <Route path="complaints" element={<MyComplaints />} />
        <Route path="complaints/:id" element={<ComplaintDetail />} />
        <Route path="feed" element={<CampusFeed />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      <Route
        path="/admin"
        element={
          <ProtectedRoute role="admin">
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminOverview />} />
        <Route path="complaints" element={<AdminComplaints />} />
        <Route path="complaints/:id" element={<AdminComplaintDetail />} />
        <Route path="map" element={<AdminMap />} />
        <Route path="analytics" element={<AdminAnalytics />} />
        <Route path="departments" element={<AdminDepartments />} />
        <Route path="ai" element={<AdminAI />} />
        <Route path="qr" element={<AdminQR />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
