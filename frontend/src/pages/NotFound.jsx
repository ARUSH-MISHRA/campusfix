import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-base p-6 text-center">
      <div className="grid h-16 w-16 place-items-center rounded-2xl bg-blue-500/10 text-blue-500">
        <Compass size={30} />
      </div>
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="text-muted">The page you are looking for does not exist.</p>
      <Link to="/" className="btn-primary">Go home</Link>
    </div>
  )
}
