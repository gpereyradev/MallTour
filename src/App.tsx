import { lazy, Suspense, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Compass, House, LayoutGrid, Map, Camera, Trophy, Stamp, ChartNoAxesColumnIncreasing, Settings2, Sun, Moon, Menu, X, Plus, LockKeyhole, Ticket, ChevronsUpDown } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Home } from './pages/Home'
import { Catalog, MallDetail } from './pages/Catalog'
import { Album } from './pages/Album'
import { Passport, Ranking, Stats, Wrapped } from './pages/Insights'
import { SettingsPage } from './pages/Settings'
import { Dialog, Empty } from './components/ui'
import { VisitForm } from './components/VisitForm'
import { neonEnabled, signIn } from './backend'
import { people } from './domain'
import type { Person } from './domain'
import { useTour } from './tour-context'

const MapPage = lazy(() => import('./pages/MapPage'))
const navigation = [
  { to: '/', label: 'Inicio', icon: House }, { to: '/malls', label: 'Catálogo', icon: LayoutGrid },
  { to: '/mapa', label: 'Mapa', icon: Map }, { to: '/album', label: 'Álbum', icon: Camera },
  { to: '/ranking', label: 'Ranking', icon: Trophy }, { to: '/pasaporte', label: 'Pasaporte', icon: Stamp },
  { to: '/estadisticas', label: 'Estadísticas', icon: ChartNoAxesColumnIncreasing },
  { to: '/ajustes', label: 'Ajustes', icon: Settings2 },
]

function Login() {
  const { configured, issue, loading, setLoginOpen } = useTour()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [activating, setActivating] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setMessage('')
    try {
      await signIn({
        email: String(form.get('email') ?? '').trim(),
        profile: form.get('profile') as Person,
        password: String(form.get('password')),
        code: activating ? String(form.get('code')).trim() : undefined,
      })
    } catch (error) { setMessage(error instanceof Error ? error.message : 'No pudimos iniciar sesión. Inténtalo otra vez.') }
    finally { setBusy(false) }
  }
  return <Dialog title={activating ? 'Activa tu perfil' : 'Entrar al pasaporte'} onClose={() => setLoginOpen(false)}>
    <p className="muted">{configured ? (activating ? 'Usa tu código de un solo uso y crea tu propia contraseña.' : 'Entra con tu perfil para registrar sus salidas.') : 'El catálogo y el mapa ya se pueden explorar. Las visitas requieren el espacio privado.'}</p>
    {configured && <form onSubmit={submit} className="form">
      {neonEnabled ? <label>Perfil<select name="profile" autoComplete="username">{people.map(name => <option key={name}>{name}</option>)}</select></label>
        : <label>Correo<input name="email" type="email" required autoComplete="username" /></label>}
      {activating && <label>Código de activación<input name="code" required maxLength={30} autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} /></label>}
      <label>{activating ? 'Crea una contraseña de al menos 12 caracteres' : 'Contraseña'}<input key={String(activating)} name="password" type="password" required minLength={activating ? 12 : undefined} autoComplete={activating ? 'new-password' : 'current-password'} /></label>
      {(message || issue) && <p className="error" role="alert">{message || issue}</p>}
      <button className="button primary" disabled={busy || loading}><LockKeyhole size={15} />{busy || loading ? 'Entrando…' : activating ? 'Activar perfil' : 'Entrar'}</button>
      {neonEnabled && <button className="button" type="button" disabled={busy} onClick={() => { setActivating(!activating); setMessage('') }}>{activating ? 'Ya tengo contraseña' : 'Activar mi cuenta'}</button>}
    </form>}
    {!configured && <button className="button primary" onClick={() => setLoginOpen(false)}>Seguir explorando</button>}
  </Dialog>
}

export function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('mall-tour-theme') === 'light' ? 'light' : 'dark')
  const [menu, setMenu] = useState(false)
  const [visit, setVisit] = useState(false)
  const { member, loading, issue, loginOpen, setLoginOpen, requireMember, toast } = useTour()
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => { document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#14111d' : '#efe6f9')
    localStorage.setItem('mall-tour-theme', theme) }, [theme])
  useEffect(() => { setMenu(false); window.scrollTo(0, 0) }, [location.pathname])
  const navItems = navigation.map(item => <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={() => setMenu(false)}><item.icon size={18} strokeWidth={1.75} />{item.label}</NavLink>)

  return <div className="shell">
    <a href="#main-content" className="skip-link" onClick={event => { event.preventDefault(); document.getElementById('main-content')?.focus() }}>Ir al contenido</a>
    <div className="shell-main">
      <header className="topbar">
        <Link className="wordmark" to="/" onClick={() => setMenu(false)}><span className="logo"><Ticket size={23} strokeWidth={2} /></span><span>Mall Tour<span className="logo-period">!</span></span></Link>
        <nav className="top-nav" aria-label="Principal">{[...navItems.slice(0, 4), navItems[5]]}</nav>
        <div className="header-actions">
          {location.pathname !== '/' && <button className="icon-button quick-visit" aria-label="Registrar visita" title="Registrar visita" onClick={() => requireMember(() => setVisit(true))}><Plus size={18} /></button>}
          <button className="icon-button" title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'} aria-label={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button>
          <button className="account" onClick={() => member ? navigate('/ajustes') : setLoginOpen(true)}>
            {member ? <span className={'avatar ' + member.name.toLowerCase()}>{member.name[0]}</span> : <LockKeyhole size={14} />}
            <span>{member?.name ?? (loading ? 'Cargando…' : 'Entrar')}</span>{member && <ChevronsUpDown size={13} />}
          </button>
          <button className="icon-button menu-toggle" aria-label={menu ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={menu} aria-controls={menu ? 'tour-menu' : undefined} onClick={() => setMenu(!menu)}>{menu ? <X size={22} /> : <Menu size={22} />}</button>
        </div>
      </header>
      {menu && <nav id="tour-menu" className="menu-sheet" aria-label="Más secciones" onKeyDown={event => {
        if (event.key === 'Escape') { setMenu(false); document.querySelector<HTMLButtonElement>('.menu-toggle')?.focus() }
      }}>{navItems}<Link to="/wrapped" onClick={() => setMenu(false)}><Compass size={18} />Resumen anual</Link></nav>}
      <main id="main-content" tabIndex={-1} className="content">
        {issue && <p className="notice" role="alert">{issue}</p>}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={location.pathname} initial={{ opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .17 }}>
            <Suspense fallback={<p role="status" className="empty">Cargando el mapa…</p>}>
              <Routes location={location}>
                <Route path="/" element={<Home addVisit={() => requireMember(() => setVisit(true))} />} />
                <Route path="/malls" element={<Catalog />} />
                <Route path="/malls/:id" element={<MallDetail />} />
                <Route path="/album" element={<Album />} />
                <Route path="/mapa" element={<MapPage />} />
                <Route path="/ranking" element={<Ranking />} />
                <Route path="/pasaporte" element={<Passport />} />
                <Route path="/estadisticas" element={<Stats />} />
                <Route path="/wrapped" element={<Wrapped />} />
                <Route path="/ajustes" element={<SettingsPage />} />
                <Route path="*" element={<Empty title="Por aquí no era" action={<Link to="/" className="button">Volver al inicio</Link>} />} />
              </Routes>
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>
      <nav className="bottom-nav" aria-label="Accesos rápidos">
        {navigation.slice(0, 4).map(item => <NavLink key={item.to} to={item.to} end={item.to === '/'}><item.icon size={19} />{item.label}</NavLink>)}
        <button aria-label="Más secciones" aria-expanded={menu} onClick={() => setMenu(!menu)}><Menu size={19} />Más</button>
      </nav>
    </div>
    {visit && <VisitForm close={() => setVisit(false)} />}
    {loginOpen && <Login />}
    {toast && <div className="toast" role="status">{toast}</div>}
  </div>
}
