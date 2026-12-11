import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, Check, Plus } from 'lucide-react'
import { malls } from '../catalog'
import { saveVisit, uploadPhoto } from '../backend'
import { today } from '../domain'
import type { Visit } from '../domain'
import { useTour } from '../tour-context'
import { Dialog } from './ui'

export function VisitForm({ close, initialMall, existing }: { close: () => void; initialMall?: string; existing?: Visit }) {
  const { refresh, notify } = useTour()
  const navigate = useNavigate()
  const [id, setId] = useState(existing?.id)
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [mallId, setMallId] = useState(existing?.mall_id ?? initialMall ?? '')
  const [uploadCount, setUploadCount] = useState(0)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '').trim()
    const money = (name: string) => value(name) === '' ? null : Number(value(name))
    setBusy(true)
    setError('')
    try {
      const visitId = await saveVisit({
        mall_id: mallId, visited_on: value('date'), food: value('food'), activities: value('activities'),
        transport: money('transport'), meals: money('meals'), entertainment: money('entertainment'),
        highlight: value('highlight'), anecdote: value('anecdote'),
        would_return: value('return') === '' ? null : value('return') === 'yes',
      }, id)
      setId(visitId)
      for (let index = uploadCount; index < files.length; index++) {
        await uploadPhoto(visitId, files[index], '')
        setUploadCount(index + 1)
      }
      await refresh()
      notify(existing ? 'Cambios guardados.' : 'Salida registrada. ¡Sello desbloqueado!')
      close()
      navigate('/album?visita=' + visitId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos guardar la salida.')
      void refresh()
    } finally { setBusy(false) }
  }

  return <Dialog title={existing ? 'Editar salida' : 'Registrar visita'} onClose={() => { if (!busy) close() }}>
    <form className="form" onSubmit={submit}>
      <div className="form-grid">
        <label>Mall<select required value={mallId} disabled={Boolean(id)} onChange={event => setMallId(event.target.value)}><option value="">Elige un mall</option>
          {[...malls].sort((a,b) => a.name.localeCompare(b.name)).map(mall => <option key={mall.id} value={mall.id}>{mall.name}</option>)}</select></label>
        <label>Fecha<input type="date" name="date" required min="2000-01-01" max={today()} defaultValue={existing?.visited_on ?? today()} /></label>
      </div>
      <div className="form-grid">
        <label>¿Qué comieron?<textarea rows={2} name="food" maxLength={3000} defaultValue={existing?.food} /></label>
        <label>¿Qué hicieron?<textarea rows={2} name="activities" maxLength={3000} defaultValue={existing?.activities} /></label>
      </div>
      <fieldset><legend>Gastos en soles</legend><p className="field-hint">Dejen el campo vacío si quedó sin registrar. Escriban 0 si fue gratis.</p>
        <div className="form-grid three">{([['transport', 'Transporte'], ['meals', 'Comida'], ['entertainment', 'Entretenimiento']] as const).map(([key, label]) => <label key={key}>{label}<input type="number" name={key} inputMode="decimal" min="0" max="99999999.99" step="0.01" defaultValue={existing?.[key] ?? ''} /></label>)}</div>
      </fieldset>
      <label>El mejor momento<textarea rows={2} name="highlight" maxLength={3000} defaultValue={existing?.highlight} /></label>
      <label>Una anécdota<textarea rows={2} name="anecdote" maxLength={3000} defaultValue={existing?.anecdote} /></label>
      <label>¿Volverían?<select name="return" defaultValue={existing?.would_return == null ? '' : existing.would_return ? 'yes' : 'no'}><option value="">Por decidir</option><option value="yes">Sí</option><option value="no">No</option></select></label>
      <label className="upload-label"><Camera size={19} /> Fotos de la salida <input type="file" accept="image/*" multiple disabled={busy} onChange={event => { setFiles(Array.from(event.target.files ?? [])); setUploadCount(0) }} /></label>
      {error && <p className="error" role="alert">{error}{id && !existing && ' La salida ya está guardada.'}</p>}
      <div className="form-actions"><button type="button" className="button" onClick={close} disabled={busy}>Cancelar</button><button className="button primary" disabled={busy || !mallId}>{existing ? <Check size={16} /> : <Plus size={16} />}{busy ? 'Guardando…' : 'Guardar visita'}</button></div>
    </form>
  </Dialog>
}
