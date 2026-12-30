import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Brain,
  Camera,
  CheckCircle2,
  GitMerge,
  Map as MapIcon,
  Moon,
  QrCode,
  ShieldCheck,
  Sun,
  ThumbsUp,
  Timer,
} from 'lucide-react'
import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'

const FEATURES = [
  { icon: Brain, title: 'AI Classification', text: 'Machine-learning model reads the complaint (English or Hinglish) and suggests the category with a confidence score.' },
  { icon: Timer, title: 'Priority + SLA', text: 'Hybrid AI predicts Low → Critical priority and sets a resolution deadline. Overdue issues are flagged.' },
  { icon: GitMerge, title: 'Duplicate Detection', text: 'Text similarity finds complaints about the same problem, so admins fix it once.' },
  { icon: ThumbsUp, title: '"Me too" Votes', text: 'Students support existing issues instead of filing duplicates. Popular issues rise to the top.' },
  { icon: MapIcon, title: 'Campus Hotspot Map', text: 'Interactive OpenStreetMap shows every open issue and the places where problems repeat.' },
  { icon: BarChart3, title: 'Analytics & Reports', text: 'Department performance, monthly trends and one-click PDF / CSV reports.' },
  { icon: Camera, title: 'Before / After Photos', text: 'Students upload evidence; maintenance uploads proof of the fix.' },
  { icon: QrCode, title: 'QR Code Reporting', text: 'Scan a QR code in any building and the form opens with the location already filled in.' },
]

export default function Landing() {
  const { user } = useAuth()
  const { theme, toggle } = useTheme()
  const home = user ? (user.role === 'admin' ? '/admin' : '/student') : '/login'

  return (
    <div className="relative min-h-screen overflow-hidden bg-base">
      <div className="glow pointer-events-none absolute inset-0" />
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />

      <header className="relative mx-auto flex max-w-7xl items-center justify-between px-5 py-5">
        <Logo />
        <div className="flex items-center gap-2">
          <button onClick={toggle} className="btn-ghost" aria-label="Toggle theme">
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          {user ? (
            <Link to={home} className="btn-primary">Open dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">Log in</Link>
              <Link to="/register" className="btn-primary">Get started</Link>
            </>
          )}
        </div>
      </header>

      <section className="relative mx-auto max-w-7xl px-5 pb-16 pt-14 text-center sm:pt-20">
        <span className="badge border-blue-500/30 bg-blue-500/10 text-blue-400">
          <Brain size={13} /> AI-powered campus maintenance
        </span>
        <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-extrabold leading-tight sm:text-6xl">
          Turning Campus Problems into{' '}
          <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-cyan-400 bg-clip-text text-transparent">
            Smart Solutions
          </span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-base text-muted sm:text-lg">
          Report broken lights, leaks, damaged roads or dirty washrooms in seconds. AI sorts, prioritises and
          routes every complaint to the right team, and you can track it until it's fixed.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to={user ? home : '/register'} className="btn-primary px-6 py-3 text-base">
            Report an issue <ArrowRight size={18} />
          </Link>
          <Link to="/login" className="btn-secondary px-6 py-3 text-base">
            Admin login
          </Link>
        </div>

        <div className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['8', 'Issue categories'],
            ['4', 'Priority levels'],
            ['24h', 'Critical SLA'],
            ['100%', 'Offline AI'],
          ].map(([v, l]) => (
            <div key={l} className="card px-4 py-4">
              <p className="font-display text-2xl font-bold">{v}</p>
              <p className="text-xs text-muted">{l}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-5 pb-16">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-5 transition hover:-translate-y-1 hover:border-blue-500/40">
              <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-blue-500/20 to-indigo-500/10 text-blue-500">
                <Icon size={20} />
              </div>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-5 pb-20">
        <div className="card grid gap-6 p-6 sm:p-8 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <h2 className="text-2xl font-bold">How it works</h2>
            <ol className="mt-5 space-y-4">
              {[
                'Student describes the problem, adds a photo and picks the location on the map.',
                'AI suggests the category, priority and a short summary, and warns about similar complaints.',
                'Admin verifies, assigns the right maintenance department and tracks the SLA.',
                'Student gets notified at every step, sees the "after" photo and rates the fix.',
              ].map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blue-600 text-xs font-bold text-white">{i + 1}</span>
                  <p className="text-sm text-muted">{s}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-2xl border border-line bg-surface2 p-5 lg:col-span-2">
            <p className="flex items-center gap-2 font-semibold">
              <ShieldCheck size={18} className="text-emerald-500" /> Demo accounts
            </p>
            <div className="mt-4 space-y-3 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase text-muted">Student</p>
                <p className="font-mono">student@campusfix.edu</p>
                <p className="font-mono text-muted">Student@123</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-muted">Administrator</p>
                <p className="font-mono">admin@campusfix.edu</p>
                <p className="font-mono text-muted">Admin@123</p>
              </div>
            </div>
            <Link to="/login" className="btn-primary mt-5 w-full">
              <CheckCircle2 size={16} /> Try the demo
            </Link>
          </div>
        </div>
      </section>

      <footer className="relative border-t border-line py-6 text-center text-xs text-muted">
        CampusFix AI · Smart Campus Issue Reporting and Management System
      </footer>
    </div>
  )
}
