import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { GraduationCap, LogIn, ShieldCheck } from 'lucide-react'
import AuthShell from '../components/AuthShell'
import { Spinner } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { errorMessage } from '../api/client'

const DEMO = {
  student: { email: 'student@campusfix.edu', password: 'Student@123' },
  admin: { email: 'admin@campusfix.edu', password: 'Admin@123' },
}

export default function Login() {
  const { login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.email || !form.password) return setError('Please enter your email and password')
    setLoading(true)
    try {
      const user = await login(form.email, form.password)
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`)
      const from = location.state?.from
      const home = user.role === 'admin' ? '/admin' : '/student'
      navigate(from && from.startsWith(home) ? from : home, { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Log in to report and track campus issues">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            className="input"
            placeholder="you@college.edu"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            autoComplete="email"
          />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            className="input"
            placeholder="••••••••"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            autoComplete="current-password"
          />
        </div>
        {error && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-500">{error}</p>}
        <button className="btn-primary w-full py-3" disabled={loading}>
          {loading ? <Spinner /> : <LogIn size={18} />} Log in
        </button>
      </form>

      <div className="mt-6">
        <p className="mb-2 text-center text-xs uppercase tracking-wide text-muted">Quick demo login</p>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="btn-secondary" onClick={() => setForm(DEMO.student)}>
            <GraduationCap size={16} /> Student
          </button>
          <button type="button" className="btn-secondary" onClick={() => setForm(DEMO.admin)}>
            <ShieldCheck size={16} /> Admin
          </button>
        </div>
      </div>

      <p className="mt-6 text-center text-sm text-muted">
        New student?{' '}
        <Link to="/register" className="font-semibold text-blue-500 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  )
}
