import axios from 'axios'

// Empty base URL = same origin; Vite's dev server forwards /api to the backend.
export const API_BASE = import.meta.env.VITE_API_URL || ''

const api = axios.create({ baseURL: API_BASE, timeout: 30000 })

// Attach the JWT to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cf_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// If the token is expired/invalid, log the user out everywhere
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || ''
    if (err.response?.status === 401 && !url.includes('/auth/login')) {
      localStorage.removeItem('cf_token')
      localStorage.removeItem('cf_user')
      window.dispatchEvent(new Event('cf-logout'))
    }
    return Promise.reject(err)
  },
)

/** Converts any API error into a short, human-readable message. */
export function errorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err?.response) {
    return 'Cannot reach the server. Make sure the backend is running on port 8000.'
  }
  const detail = err.response.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) return detail.map((d) => d.msg).join(', ')
  return fallback
}

/** Full URL for an uploaded image path like /uploads/abc.png */
export const fileUrl = (path) => `${API_BASE}${path}`

/** Downloads a protected file (PDF/CSV) using the JWT. */
export async function downloadFile(url, filename) {
  const res = await api.get(url, { responseType: 'blob' })
  const href = URL.createObjectURL(res.data)
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}

export default api
