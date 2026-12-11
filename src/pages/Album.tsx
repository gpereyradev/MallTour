import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarDays, Camera, Pencil, Plus, Trash2 } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { cleanupArchived, deletePhoto, deleteVisit, saveCaption, uploadPhoto } from '../backend'
import { mallById } from '../catalog'
import { dateLabel, soles, spend } from '../domain'
import type { Photo, Visit } from '../domain'
import { useTour } from '../tour-context'
import { Confirm, Dialog, Empty, PrivatePhoto } from '../components/ui'
import { VisitForm } from '../components/VisitForm'

export function Album() {
  const { tour, requireMember } = useTour()
  const [params, setParams] = useSearchParams()
  const [adding, setAdding] = useState(false)
  const focused = params.get('visita')
  const [year, setYear] = useState('')
  const years = [...new Set(tour.visits.map(visit => visit.visited_on.slice(0, 4)))].sort().reverse()
  const visits = [...tour.visits].sort((a, b) => b.visited_on.localeCompare(a.visited_on)).filter(visit => (!focused || visit.id === focused) && (!year || focused || visit.visited_on.startsWith(year)))

  return <>
    <div className="page-intro"><div><h1>Nuestro álbum<span>.</span></h1><p>Las salidas que queremos volver a mirar.</p></div><button className="button primary" onClick={() => requireMember(() => setAdding(true))}><Plus size={17} /> Registrar visita</button></div>
    {focused ? <button className="button space-after" onClick={() => setParams({})}>Ver todas las salidas</button> :
      years.length > 0 && <label className="inline-select space-after"><span className="sr-only">Año de la salida</span><select value={year} onChange={event => setYear(event.target.value)}><option value="">Todos los años</option>{years.map(value => <option key={value}>{value}</option>)}</select></label>}
    {visits.length ? <div className="timeline">{visits.map(visit => <AlbumEntry key={visit.id} visit={visit} onDelete={() => { if (focused) setParams({}) }} />)}</div>
      : <Empty title={focused ? 'Esta salida ya no aparece en el álbum' : 'El álbum todavía está en blanco'} action={!focused && <button className="button" onClick={() => requireMember(() => setAdding(true))}>Registrar una salida</button>}>{!focused && 'Acá quedan las fotos, los gastos y la historia de cada cita.'}</Empty>}
    {adding && <VisitForm close={() => setAdding(false)} />}
  </>
}

function PhotoDialog({ visitId, photo, editing, close }: { visitId: string; photo?: Photo; editing?: boolean; close: () => void }) {
  const { refresh, notify } = useTour()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const caption = String(data.get('caption') ?? '').trim()
    setBusy(true)
    setError('')
    try {
      const file = data.get('photo')
      if (photo) await saveCaption(photo, caption)
      else if (file instanceof File && file.size > 0) await uploadPhoto(visitId, file, caption)
      else throw new Error('Elige una foto para subir.')
      await refresh()
      notify(photo ? 'Texto de la foto guardado.' : 'Foto guardada en el álbum.')
      close()
    } catch (err) { setError(err instanceof Error ? err.message : 'No pudimos guardar la foto.'); setBusy(false) }
  }
  return <Dialog title={photo ? editing ? 'Editar texto de la foto' : 'Foto de la salida' : 'Agregar foto'} onClose={() => { if (!busy) close() }}>
    {photo && <div className="photo-view"><PrivatePhoto photo={photo} large /></div>}
    {editing || !photo ? <form className="form" onSubmit={submit}>
      {!photo && <label>Foto<input type="file" name="photo" accept="image/*" required /></label>}
      <label>Texto de la foto<input name="caption" maxLength={400} defaultValue={photo?.caption} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar foto'}</button>
    </form> : photo?.caption && <p>{photo.caption}</p>}
  </Dialog>
}

function AlbumEntry({ visit, onDelete }: { visit: Visit; onDelete: () => void }) {
  const { tour, refresh, member, notify } = useTour()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [photoDialog, setPhotoDialog] = useState<{ photo?: Photo; editing?: boolean } | null>(null)
  const [photoDelete, setPhotoDelete] = useState<Photo>()
  const mall = mallById.get(visit.mall_id)
  const photos = tour.photos.filter(photo => photo.visit_id === visit.id)
  const spending = spend(visit)
  useEffect(() => {
    if (!member) {
      setEditing(false)
      setDeleting(false)
      setPhotoDialog(null)
      setPhotoDelete(undefined)
    }
  }, [member])

  return <article className="timeline-entry">
    <div className="timeline-date"><CalendarDays size={15} />{dateLabel(visit.visited_on)}</div>
    <div className="panel entry-panel">
      <div className="entry-heading"><div><h2>{mall ? <Link to={'/malls/' + mall.id}>{mall.name}</Link> : visit.mall_id}</h2><p>{mall?.zone}{visit.would_return != null && ' · ' + (visit.would_return ? 'Sí volveríamos' : 'No volveríamos')}</p></div>
        {member && <div className="action-group"><button className="icon-button" title="Editar salida" aria-label="Editar salida" onClick={() => setEditing(true)}><Pencil size={17} /></button><button className="icon-button" title="Eliminar salida" aria-label="Eliminar salida" onClick={() => setDeleting(true)}><Trash2 size={17} /></button></div>}
      </div>
      {visit.highlight && <blockquote>{visit.highlight}</blockquote>}
      <div className="entry-facts">{([['Qué comimos', visit.food], ['Qué hicimos', visit.activities], ['La anécdota', visit.anecdote]]).filter(([, text]) => text).map(([label, text]) => <div key={label}><h3>{label}</h3><p>{text}</p></div>)}</div>
      {spending != null && <div className="expense-row">{([['Transporte', visit.transport], ['Comida', visit.meals], ['Entretenimiento', visit.entertainment], ['Total registrado', spending]] as const).map(([label, amount]) => <div key={label}><span>{label}</span><strong>{amount == null ? '—' : soles(amount)}</strong></div>)}</div>}
      {photos.length > 0 && <div className="memory-grid">{photos.map(photo => <figure key={photo.id} className="memory-card">
        <button className="memory-open" onClick={() => setPhotoDialog({ photo })} aria-label={'Ver foto: ' + (photo.caption || 'recuerdo')}><PrivatePhoto photo={photo} /></button>
        <figcaption><span>{photo.caption || tour.members.find(item => item.user_id === photo.author)?.name}</span>{member?.user_id === photo.author && <div><button className="icon-button" onClick={() => setPhotoDialog({ photo, editing: true })} aria-label="Editar texto de la foto"><Pencil size={14} /></button><button className="icon-button" onClick={() => setPhotoDelete(photo)} aria-label="Eliminar foto"><Trash2 size={14} /></button></div>}</figcaption>
      </figure>)}</div>}
      <div className="action-group entry-actions">{member && <button className="button" onClick={() => setPhotoDialog({})}><Camera size={16} /> Agregar foto</button>}{mall && <Link className="button" to={'/malls/' + mall.id}>Ver ficha y reseñas</Link>}</div>
    </div>
    {editing && <VisitForm existing={visit} close={() => setEditing(false)} />}
    {deleting && <Confirm title="Eliminar esta salida" description="Se quitarán la salida y sus fotos del álbum de ambos. Las reseñas del mall se conservan por separado." close={() => setDeleting(false)} confirm={async () => { await deleteVisit(visit.id); await refresh(); void cleanupArchived().catch(() => notify('La salida se quitó. La limpieza de fotos se reintentará al volver a entrar.')); notify('Salida eliminada.'); onDelete() }} />}
    {photoDialog && <PhotoDialog visitId={visit.id} photo={photoDialog.photo} editing={photoDialog.editing} close={() => setPhotoDialog(null)} />}
    {photoDelete && <Confirm title="Eliminar foto" description="La foto dejará de aparecer en el álbum de ambos." close={() => setPhotoDelete(undefined)} confirm={async () => { await deletePhoto(photoDelete); await refresh(); notify('Foto eliminada.') }} />}
  </article>
}
