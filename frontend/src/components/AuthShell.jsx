import { Link } from 'react-router-dom'
import { Brain, CheckCircle2, MapPin } from 'lucide-react'
import Logo from './Logo'

/** Split-screen layout used by the login and register pages. */
export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen bg-base lg:grid-cols-2">
      <div className="relative hidden overflow-hidden border-r border-line bg-surface lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="glow pointer-events-none absolute inset-0" />
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-60" />
        <Link to="/" className="relative">
          <Logo size="lg" />
        </Link>
        <div className="relative">
          <h2 className="text-4xl font-extrabold leading-tight">
            Turning Campus Problems
            <br />
            into <span className="bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">Smart Solutions</span>
          </h2>
          <ul className="mt-8 space-y-4 text-sm text-muted">
            <li className="flex items-center gap-3"><Brain className="text-blue-500" size={18} /> AI suggests category, priority and summary instantly</li>
            <li className="flex items-center gap-3"><MapPin className="text-blue-500" size={18} /> Pin the exact spot on the campus map</li>
            <li className="flex items-center gap-3"><CheckCircle2 className="text-blue-500" size={18} /> Track every step until it's resolved</li>
          </ul>
        </div>
        <p className="relative text-xs text-muted">Smart Campus Issue Reporting and Management System</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md animate-fade-in">
          <Link to="/" className="mb-8 inline-block lg:hidden">
            <Logo />
          </Link>
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="mb-8 mt-1.5 text-sm text-muted">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  )
}
