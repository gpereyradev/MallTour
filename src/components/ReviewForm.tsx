import { useState } from 'react'
import type { FormEvent } from 'react'
import { Check, LockKeyhole } from 'lucide-react'
import { categories } from '../domain'
import type { Mall, Review } from '../domain'
import { saveReview } from '../backend'
import { useTour } from '../tour-context'
import { Dialog } from './ui'

export function ReviewForm({ mall, close, review }: { mall: Mall; close: () => void; review?: Review }) {
  const { member, tour, refresh, notify } = useTour()
  const [scores, setScores] = useState<(number | null)[]>(review?.scores ?? categories.map(() => null))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const completed = scores.every(value => value !== null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!member || !completed) return
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '').trim()
    setBusy(true)
    setError('')
    try {
      await saveReview({ mall_id: mall.id, scores: scores as number[], opinion: text('opinion'), best: text('best'), worst: text('worst'), overrated: text('overrated') === '' ? null : text('overrated') === 'yes' }, member.user_id)
      await refresh()
      notify('Reseña guardada.')
      close()
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar.'); setBusy(false) }
  }

  return <Dialog title={review ? 'Editar mi reseña' : 'Calificar ' + mall.name} onClose={() => { if (!busy) close() }}>
    <form className="form" onSubmit={submit}>
      {tour.settings.blind_reviews && <p className="notice"><LockKeyhole size={15} /> Las reseñas se revelan cuando ambos califican este mall.</p>}
      <div className="rating-form">
        {categories.map((label, index) => <label key={label}>{label}<select required aria-label={label} value={scores[index] ?? ''} onChange={event => setScores(previous => previous.map((value, i) => i === index ? (event.target.value === '' ? null : Number(event.target.value)) : value))}>
          <option value="">—</option>{Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </select></label>)}
      </div>
      <div className="score-preview"><span>Tu nota</span><strong>{completed ? scores.reduce<number>((sum, value) => sum + (value ?? 0), 0) : '—'} / 100</strong></div>
      <label>Tu reseña<textarea name="opinion" defaultValue={review?.opinion} rows={3} maxLength={4000} /></label>
      <div className="form-grid"><label>Lo mejor<textarea name="best" defaultValue={review?.best} rows={2} maxLength={1500} /></label><label>Lo peor<textarea name="worst" defaultValue={review?.worst} rows={2} maxLength={1500} /></label></div>
      <label>¿Te pareció sobrevalorado?<select name="overrated" defaultValue={review?.overrated == null ? '' : review.overrated ? 'yes' : 'no'}><option value="">Sin opinión</option><option value="yes">Sí</option><option value="no">No</option></select></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="form-actions"><button className="button" type="button" disabled={busy} onClick={close}>Cancelar</button><button className="button primary" disabled={!completed || busy}><Check size={16} />{busy ? 'Guardando…' : 'Guardar reseña'}</button></div>
    </form>
  </Dialog>
}
