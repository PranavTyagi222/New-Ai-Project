/**
 * FinWise AI — Centralized API Service
 * All backend calls go through this module.
 * Base URL reads from env variable; falls back to localhost.
 */

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

function getToken() {
  return localStorage.getItem('finwise_token')
}

async function request(method, path, body = null, requiresAuth = true) {
  const headers = { 'Content-Type': 'application/json' }

  if (requiresAuth) {
    const token = getToken()
    if (!token) throw new Error('Not authenticated. Please login.')
    headers['Authorization'] = `Bearer ${token}`
  }

  const options = { method, headers }
  if (body) options.body = JSON.stringify(body)

  const url = `${BASE_URL}${path}`
  const response = await fetch(url, options)

  if (response.status === 401) {
    localStorage.removeItem('finwise_token')
    localStorage.removeItem('finwise_user')
    window.location.href = '/login'
    throw new Error('Session expired. Please login again.')
  }

  let data
  try {
    data = await response.json()
  } catch {
    if (!response.ok) throw new Error(`Server error: ${response.status}`)
    return null
  }

  if (!response.ok) {
    const message = data?.detail || data?.message || `Request failed: ${response.status}`
    throw new Error(typeof message === 'string' ? message : JSON.stringify(message))
  }

  return data
}

// ── Auth ────────────────────────────────────────────────────────────────────

export const authAPI = {
  register: (name, email, password) =>
    request('POST', '/api/v1/auth/register', { name, email, password }, false),

  login: (email, password) =>
    request('POST', '/api/v1/auth/login', { email, password }, false),

  me: () => request('GET', '/api/v1/auth/me'),
}

// ── Baseline / Profile ───────────────────────────────────────────────────────

export const baselineAPI = {
  get: () => request('GET', '/api/v1/baseline'),

  save: (data) => request('POST', '/api/v1/baseline', data),
}

// ── Decisions ────────────────────────────────────────────────────────────────

export const decisionsAPI = {
  simulate: (data) => request('POST', '/api/v1/decisions/simulate', data),

  logDecision: (data) => request('POST', '/api/v1/decisions/log', data),

  getHistory: () => request('GET', '/api/v1/decisions/log'),
}

export default { authAPI, baselineAPI, decisionsAPI }
