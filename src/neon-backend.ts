import type { Person } from './domain'
import { deployedApiUrl } from './deployment'

const sessionKey = 'mall-tour.neon-session.v1'
const configuredUrl = (import.meta.env.VITE_MALL_TOUR_API_URL as string | undefined) || deployedApiUrl
export const apiUrl = configuredUrl.replace(/\/+$/, '')
const listeners = new Set<(user: string) => void>()
let user = ''
let token = sessionStorage.getItem(sessionKey) ?? ''

function setSession(newUser: string, newToken: string) {
  user = newUser
  token = newToken
  if (token) sessionStorage.setItem(sessionKey, token)
  else sessionStorage.removeItem(sessionKey)
  listeners.forEach(listener => listener(user))
}

async function request(path: string, init?: RequestInit, privateRequest = true) {
  const headers = new Headers(init?.headers)
  const requestToken = token
  if (privateRequest && requestToken) headers.set('Authorization', 'Bearer ' + requestToken)
  let response: Response
  try {
    response = await fetch(apiUrl + path, { ...init, headers, credentials: 'omit', cache: 'no-store' })
  } catch {
    throw new Error('No pudimos conectar con el pasaporte. Revisa tu conexión e inténtalo otra vez.')
  }
  if (!response.ok) {
    if (response.status === 401 && privateRequest && requestToken && token === requestToken) setSession('', '')
    const body = await response.json().catch(() => null)
    throw new Error(body?.message ?? (response.status === 413 ? 'La foto supera los 3 MB. Prueba con una imagen más pequeña.' : 'No pudimos completar la acción. Inténtalo otra vez.'))
  }
  return response
}

function json(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}

export async function neonSignIn(profile: Person, password: string, code?: string) {
  const response = await request(code !== undefined ? '/auth/activate' : '/auth/sign-in', json('POST', { profile, password, code }), false)
  const session = await response.json() as { user: string; token: string }
  setSession(session.user, session.token)
}

export function observeNeonSession(listener: (user: string) => void) {
  listeners.add(listener)
  if (!token || user) queueMicrotask(() => { if (listeners.has(listener)) listener(user) })
  else {
    const restoredToken = token
    void request('/auth/session').then(response => response.json()).then(session => {
      if (token === restoredToken) setSession(session.user, token)
    }).catch(() => { if (listeners.has(listener) && !user) listener('') })
  }
  return () => { listeners.delete(listener) }
}

export async function neonSignOut() {
  const activeToken = token
  try { if (activeToken) await request('/auth/session', { method: 'DELETE' }) }
  finally { if (token === activeToken) setSession('', '') }
}

export async function api<T>(path: string, method = 'GET', value?: unknown): Promise<T> {
  const response = await request(path, value === undefined ? { method } : json(method, value))
  return response.json() as Promise<T>
}

export async function downloadNeonPhoto(path: string) {
  return (await request(path)).blob()
}

export async function uploadNeonPhoto(visitId: string, file: Blob, caption: string) {
  await request('/visits/' + visitId + '/photos?' + new URLSearchParams({ caption }), {
    method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: file,
  })
}
