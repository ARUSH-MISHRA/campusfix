import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import AuthShell from '../components/AuthShell'
import { Spinner } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { errorMessage } from '../api/client'

export default function Register() {
  const { register } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', student_id: '', email: '', password: '', confirm: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const validate = () => {
    if (form.name.trim().length < 2) return 'Please enter your full name'
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) return 'Please enter a valid email'
    if (form.password.length < 6) return 'Password must be at least 6 characters'
    if (form.password !== form.confirm) return 'Passwords do not match'
    return ''
  }

  const submit = async (e) => {
    e.preventDefault()
    const v = validate()
    setError(v)
    if (v) return
    setLoading(true)
    try {
      await register({
        name: form.name,
        email: form.email,
        password: form.password,
        student_id: form.student_id || null,
      })
      toast.success('Account created! You can now report issues.')
      navigate('/student', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Create student account" subtitle="Join your campus community in under a minute">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Full name</label>
            <input className="input" value={form.name} onChange={set('name')} placeholder="Aarav Mehta" />
          </div>
          <div>
            <label className="label">Registration no. (optional)</label>
            <input className="input" value={form.student_id} onChange={set('student_id')} placeholder="23BCE10001" />
          </div>
        </div>
        <div>
          <label className="label">College email</label>
          <input type="email" className="input" value={form.email} onChange={set('email')} placeholder="you@college.edu" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Password</label>
            <input type="password" className="input" value={form.password} onChange={set('password')} placeholder="Min. 6 characters" />
          </div>
          <div>
            <label className="label">Confirm password</label>
            <input type="password" className="input" value={form.confirm} onChange={set('confirm')} placeholder="Repeat password" />
          </div>
        </div>
        {error && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-500">{error}</p>}
        <button className="btn-primary w-full py-3" disabled={loading}>
          {loading ? <Spinner /> : <UserPlus size={18} />} Create account
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-blue-500 hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  )
}
