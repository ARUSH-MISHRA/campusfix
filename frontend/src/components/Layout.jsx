import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  Brain,
  Building2,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Map as MapIcon,
  Megaphone,
  Menu,
  Moon,
  PlusCircle,
  QrCode,
  Sun,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useMeta } from '../context/MetaContext'
import NotificationBell from './NotificationBell'
import Logo from './Logo'

const NAV = {
  student: [
    { to: '/student', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/student/new', label: 'Report an Issue', icon: PlusCircle },
    { to: '/student/complaints', label: 'My Complaints', icon: ListChecks },
    { to: '/student/feed', label: 'Campus Issues', icon: Megaphone },
    { to: '/student/notifications', label: 'Notifications', icon: Bell },
  ],
  admin: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/complaints', label: 'Complaints', icon: ListChecks },
    { to: '/admin/map', label: 'Campus Map', icon: MapIcon },
    { to: '/admin/analytics', label: 'Analytics & Reports', icon: BarChart3 },
    { to: '/admin/departments', label: 'Departments', icon: Building2 },
    { to: '/admin/ai', label: 'AI Model', icon: Brain },
    { to: '/admin/qr', label: 'QR Codes', icon: QrCode },
    { to: '/admin/notifications', label: 'Notifications', icon: Bell },
  ],
}

export default function Layout() {
  const { user, logout } = useAuth()
  const { theme, toggle } = useTheme()
  const { error: metaError, reload } = useMeta()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const items = NAV[user?.role] || []

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-5">
        <Logo />
        <button className="text-muted lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu">
          <X size={20} />
        </button>
      </div>
      <div className="px-5 pb-3">
        <span className="badge border-blue-500/30 bg-blue-500/10 text-blue-400">
          {user?.role === 'admin' ? 'Administrator' : 'Student'} Portal
        </span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={() => setMobileOpen(false)} className="nav-link">
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="m-3 rounded-2xl border border-line bg-surface2 p-3">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 font-bold text-white">
            {user?.name?.[0]?.toUpperCase() || 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user?.name}</p>
            <p className="truncate text-xs text-muted">{user?.email}</p>
          </div>
          <button onClick={handleLogout} className="text-muted transition hover:text-rose-500" title="Log out">
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </div>
  )

  const current = items.find((i) => (i.end ? location.pathname === i.to : location.pathname.startsWith(i.to)))

  return (
    <div className="min-h-screen bg-base">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-line bg-surface lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[1300] lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 animate-slide-in border-r border-line bg-surface">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-base/80 px-4 backdrop-blur-xl sm:px-6">
          <button className="text-muted lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu size={22} />
          </button>
          <p className="truncate text-sm font-medium text-muted">{current?.label || 'CampusFix AI'}</p>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={toggle}
              className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface2 text-muted transition hover:text-fg"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <NotificationBell />
          </div>
        </header>

        {metaError && (
          <div className="no-print mx-4 mt-4 flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm sm:mx-6">
            <span>Cannot reach the backend server. Start it with <code>uvicorn app.main:app --reload</code>.</span>
            <button className="btn-secondary btn-sm" onClick={reload}>Retry</button>
          </div>
        )}

        <main className="mx-auto max-w-7xl animate-fade-in p-4 sm:p-6" key={location.pathname}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
