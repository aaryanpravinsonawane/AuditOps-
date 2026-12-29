import axios from 'axios'

const TOKEN_KEY = 'auditops_auth_token'
const ORG_KEY = 'auditops_auth_org'

const defaultApiUrl =
  typeof window !== 'undefined'
    ? `http://${window.location.hostname}:8000`
    : 'http://127.0.0.1:8000'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || defaultApiUrl,
  timeout: 120000,
})

api.interceptors.request.use((config) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null
  if (token) {
    config.headers = config.headers || {}
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export function saveAuthSession(token, organization) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(ORG_KEY, JSON.stringify(organization))
}

export function getAuthSession() {
  try {
    const token = localStorage.getItem(TOKEN_KEY)
    const rawOrg = localStorage.getItem(ORG_KEY)
    if (!token || !rawOrg) return null
    return { token, organization: JSON.parse(rawOrg) }
  } catch {
    return null
  }
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(ORG_KEY)
}

export function formatINR(value) {
  const num = Number(value || 0)
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num)
}

export function formatDateTime(isoString) {
  if (!isoString) return '—'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return String(isoString)
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatDuration(ms) {
  const value = Number(ms || 0)
  if (!value) return '0 ms'
  if (value >= 1000) return `${(value / 1000).toFixed(2)} s`
  return `${Math.round(value)} ms`
}

export function formatMonthLabel(ym) {
  if (!ym || ym === 'ALL') return 'All Months'
  const [year, month] = String(ym).split('-')
  const date = new Date(Number(year), Number(month) - 1, 1)
  if (Number.isNaN(date.getTime())) return ym
  return new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(date)
}

export default api
