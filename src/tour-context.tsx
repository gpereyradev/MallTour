import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { cleanupArchived, getTour, supabase } from './backend'
import { emptyTour } from './domain'
import type { Member, Tour } from './domain'

type TourContext = {
  tour: Tour; member: Member | undefined; configured: boolean; loading: boolean; issue: string
  loginOpen: boolean; setLoginOpen: (open: boolean) => void; refresh: () => Promise<void>;
  requireMember: (action: () => void) => void; toast: string; notify: (message: string) => void
}
const Context = createContext<TourContext | null>(null)

export function TourProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState('')
  const [tour, setTour] = useState(emptyTour)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [issue, setIssue] = useState('')
  const [loginOpen, setLoginOpen] = useState(false)
  const [toast, notify] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const activeUser = useRef('')
  const request = useRef(0)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_, session) => {
      const id = session?.user.id ?? ''
      if (id !== activeUser.current) {
        activeUser.current = id
        request.current++
        setTour(emptyTour)
        setIssue('')
        setLoading(Boolean(id))
        setUser(id)
      } else if (!id) setLoading(false)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const refresh = useCallback(async () => {
    const id = activeUser.current
    if (!id) return
    const ticket = ++request.current
    try {
      const result = await getTour()
      if (id !== activeUser.current || ticket !== request.current) return
      setTour(result)
      setIssue('')
      setLoginOpen(false)
    } catch (error) {
      if (id !== activeUser.current || ticket !== request.current) return
      setIssue(error instanceof Error ? error.message : 'No pudimos sincronizar los datos.')
    } finally {
      if (id === activeUser.current && ticket === request.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!user) return
    void refresh()
    const sync = () => { if (document.visibilityState === 'visible') void refresh() }
    const interval = setInterval(sync, 12000)
    window.addEventListener('focus', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [refresh, user])

  const member = tour.members.find(item => item.user_id === user)
  const memberId = member?.user_id
  useEffect(() => {
    if (memberId) void cleanupArchived().catch(() => {})
  }, [memberId])

  useEffect(() => {
    if (!toast) return
    timer.current = setTimeout(() => notify(''), 4500)
    return () => clearTimeout(timer.current)
  }, [toast])

  return <Context.Provider value={{
    tour, member, configured: Boolean(supabase), loading, issue, loginOpen, setLoginOpen, refresh, toast, notify,
    requireMember: action => member ? action() : setLoginOpen(true),
  }}>{children}</Context.Provider>
}

export function useTour() {
  const value = useContext(Context)
  if (!value) throw new Error('Falta TourProvider')
  return value
}
