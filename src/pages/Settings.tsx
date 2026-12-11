import { useState } from 'react'
import type { FormEvent } from 'react'
import { Download, LogOut, LockKeyhole, RefreshCw } from 'lucide-react'
import { downloadFile, getTour, makeBackup, saveSettings, supabase } from '../backend'
import { Empty } from '../components/ui'
import { today } from '../domain'
import { useTour } from '../tour-context'

export function SettingsPage() {
  const { member, tour, requireMember, refresh, notify } = useTour()
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [photos, setPhotos] = useState(true)

  function run(tag: string, operation: () => Promise<void>) {
    setBusy(tag)
    setError('')
    void operation().catch(err => setError(err.message)).finally(() => setBusy(''))
  }

  function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    run('settings', async () => {
      await saveSettings({ start_date: String(data.get('date') ?? '') || null, blind_reviews: data.get('blind') === 'on' })
      await refresh()
      notify('Ajustes guardados.')
    })
  }

  return <>
    <div className="page-intro"><div><h1>Ajustes<span>.</span></h1><p>Acceso privado y respaldo de sus recuerdos.</p></div></div>
    {!member ? <Empty title="Entren a su espacio privado" action={<button className="button primary" onClick={() => requireMember(() => {})}><LockKeyhole size={16} /> Entrar</button>} /> :
      <>
        <section className="setting-row"><div><h2>Tu cuenta</h2><p>Cada persona califica desde su propio perfil.</p></div><div className="panel settings-panel"><strong>{member.name}</strong>
          <div className="action-group"><button className="button" disabled={!!busy} onClick={() => run('sync', refresh)}><RefreshCw size={16} />{busy === 'sync' ? 'Sincronizando…' : 'Sincronizar ahora'}</button>
            <button className="button" disabled={!!busy} onClick={() => run('signout', async () => { const result = await supabase!.auth.signOut(); if (result.error) throw result.error })}><LogOut size={16} /> Cerrar sesión</button></div>
        </div></section>
        <section className="setting-row"><div><h2>El reto de ambos</h2><p>Los cambios de esta sección se comparten entre los dos.</p></div><form className="panel form settings-panel" onSubmit={update} key={String(tour.settings.start_date) + tour.settings.blind_reviews}>
          <label>Inicio del reto<input name="date" type="date" min="2000-01-01" max={today()} defaultValue={tour.settings.start_date ?? ''} /></label>
          <p className="field-hint">Si lo dejan vacío, contamos desde la primera salida registrada.</p>
          <label className="checkbox-label"><input type="checkbox" name="blind" defaultChecked={tour.settings.blind_reviews} /> Ocultar las reseñas hasta que ambos califiquen</label>
          <button className="button primary" disabled={!!busy}>{busy === 'settings' ? 'Guardando…' : 'Guardar ajustes'}</button>
        </form></section>
        <section className="setting-row"><div><h2>Respaldo</h2><p>Descarga las visitas, ajustes y reseñas visibles. Cada uno puede exportar su propia reseña pendiente de revelar.</p></div><div className="panel form settings-panel">
          <label className="checkbox-label"><input type="checkbox" checked={photos} onChange={event => setPhotos(event.target.checked)} /> Incluir fotos privadas</label>
          <button className="button" disabled={!!busy} onClick={() => run('backup', async () => {
            downloadFile(await makeBackup(await getTour(), photos), 'mall-tour-' + today() + '.json')
            notify('Respaldo descargado.')
          })}><Download size={16} />{busy === 'backup' ? 'Preparando archivo…' : 'Descargar respaldo JSON'}</button>
        </div></section>
      </>}
    {error && <p className="error" role="alert">{error}</p>}
  </>
}
