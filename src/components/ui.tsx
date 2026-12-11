import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowRight, Camera, Check, MapPin, Ticket, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getPhoto } from '../backend'
import type { Mall, Photo } from '../domain'

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const el = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = el.current
    if (dialog && !dialog.open) dialog.showModal()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog?.close()
      document.body.style.overflow = previous
    }
  }, [])
  return <dialog ref={el} className="dialog" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose() }}>
    <div className="dialog-heading"><h2 id={titleId}>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Cerrar"><X size={20} /></button></div>
    {children}
  </dialog>
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="empty"><Ticket size={29} strokeWidth={1.35} aria-hidden /><h3>{title}</h3>{children && <p>{children}</p>}{action}</div>
}

export function MallImage({ mall, eager = false }: { mall: Mall; eager?: boolean }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [mall.photo?.url])
  return mall.photo && !failed
    ? <img src={mall.photo.url} alt={mall.name} loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(true)} />
    : <div className="photo-placeholder" aria-label="Foto no disponible"><MapPin strokeWidth={1.2} size={32} /><span>{mall.district}</span></div>
}

export function MallCard({ mall, visited, note }: { mall: Mall; visited: boolean; note?: number | null }) {
  return <Link to={'/malls/' + mall.id} className="mall-card">
    <div className="mall-cover"><MallImage mall={mall} /><span className={'visit-label' + (visited ? ' visited' : '')}>{visited ? <Check size={12} /> : <i />}{visited ? 'Visitado' : 'Pendiente'}</span></div>
    <div className="mall-card-body"><span>{mall.zone} · {mall.district}</span><h3>{mall.name}</h3>{note != null && <span>{note.toLocaleString('es-PE')} / 100</span>}<ArrowRight aria-hidden size={17} /></div>
  </Link>
}

export function PrivatePhoto({ photo, large = false }: { photo: Photo; large?: boolean }) {
  const [result, setResult] = useState<{ url?: string; failed?: boolean }>({})
  useEffect(() => {
    let disposed = false
    let objectUrl: string | undefined
    setResult({})
    void getPhoto({ path: photo.path }).then(blob => {
      if (disposed) return
      objectUrl = URL.createObjectURL(blob)
      setResult({ url: objectUrl })
    }).catch(() => { if (!disposed) setResult({ failed: true }) })
    return () => { disposed = true; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [photo.path])
  return result.url ? <img className={large ? 'memory-large' : 'memory-image'} src={result.url} alt={photo.caption || 'Foto de la salida'} />
    : <div className="photo-placeholder"><Camera size={26} /><span>{result.failed ? 'Foto no disponible' : 'Cargando foto…'}</span></div>
}

export function SectionHeader({ title, to, label }: { title: string; to?: string; label?: string }) {
  return <div className="section-heading"><h2>{title}</h2>{to && <Link className="text-link" to={to}>{label}<ArrowRight size={15} /></Link>}</div>
}

export function Confirm({ title, description, confirm, close }: { title: string; description: string; confirm: () => Promise<void>; close: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <Dialog title={title} onClose={() => { if (!busy) close() }}>
    <p className="muted">{description}</p>{error && <p className="error" role="alert">{error}</p>}
    <div className="form-actions"><button className="button" disabled={busy} onClick={close}>Cancelar</button>
      <button className="button danger" disabled={busy} onClick={async () => {
        setBusy(true)
        try { await confirm(); close() } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo eliminar.'); setBusy(false) }
      }}>{busy ? 'Eliminando…' : 'Eliminar'}</button></div>
  </Dialog>
}
