import { useState } from 'react'
import { ArrowLeft, ArrowUpRight, ChevronRight, LockKeyhole, MapPin, Plus, Search, Star } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { malls, mallById } from '../catalog'
import { categories, dateLabel, directions, normalize, numberLabel, score, summarize, zones } from '../domain'
import type { Mall, Person, Review } from '../domain'
import { deleteReview, saveFavorite, saveSettings } from '../backend'
import { useTour } from '../tour-context'
import { Confirm, Empty, MallCard, MallImage, PrivatePhoto, SectionHeader } from '../components/ui'
import { VisitForm } from '../components/VisitForm'
import { ReviewForm } from '../components/ReviewForm'

export function Catalog() {
  const { tour } = useTour()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const zone = params.get('zona') ?? ''
  const state = params.get('estado') ?? ''
  const { visited, rows } = summarize(tour, malls)
  const filtered = malls.filter(mall => (!zone || mall.zone === zone)
    && (!state || (state === 'visitado') === visited.has(mall.id))
    && normalize([mall.name, mall.district, mall.address].join(' ')).includes(normalize(query.trim())))
  function filter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  return <>
    <div className="page-intro"><div><h1>Catálogo<span>.</span></h1><p>{malls.length} malls de Lima y Callao para recorrer.</p></div></div>
    <div className="filter-bar"><label className="search-field"><Search size={18} /><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar un mall o distrito" aria-label="Buscar un mall o distrito" /></label>
      <label className="inline-select"><span className="sr-only">Estado</span><select value={state} onChange={event => filter('estado', event.target.value)}><option value="">Todos los estados</option><option value="visitado">Visitados</option><option value="pendiente">Pendientes</option></select></label></div>
    <div className="chip-row" aria-label="Filtrar por zona">{['', ...zones].map(item => <button key={item} className={'chip' + (zone === item ? ' selected' : '')} aria-pressed={zone === item} onClick={() => filter('zona', item)}>{item || 'Todas las zonas'}</button>)}</div>
    <p className="results-count">{filtered.length} {filtered.length === 1 ? 'mall' : 'malls'}</p>
    {filtered.length ? <div className="mall-grid catalog-grid">{filtered.map(mall => <MallCard key={mall.id} mall={mall} visited={visited.has(mall.id)} note={rows.find(row => row.mall.id === mall.id)?.pair} />)}</div>
    : <Empty title="No encontramos ese mall" action={<button className="button" onClick={() => { setQuery(''); setParams({}) }}>Limpiar filtros</button>}>Prueba con otro nombre o cambia de zona.</Empty>}
    <details className="catalog-note"><summary>Cómo armamos el catálogo</summary><p>Incluye malls y outlets con oferta comercial independiente. Las fichas enlazan sus fuentes y las fotos tienen crédito. Las visitas privadas empiezan en blanco.</p></details>
  </>
}

function ReviewCard({ person, review, locked }: { person: Person; review?: Review; locked: boolean }) {
  return <div className="panel review-card">
    <div className="review-heading"><div><span className={'avatar ' + person.toLowerCase()}>{person[0]}</span><strong>{person}</strong></div><b>{review ? score(review) : '—'}<small> / 100</small></b></div>
    {review ? <><div className="review-scores">{categories.map((category, i) => <div key={category}><span>{category}</span><strong>{review.scores[i]}/10</strong></div>)}</div>
      {review.opinion && <p>{review.opinion}</p>}{review.best && <p><b>Lo mejor</b> · {review.best}</p>}{review.worst && <p><b>Lo peor</b> · {review.worst}</p>}</>
      : <p className="muted">{locked ? 'Disponible cuando los dos hayan calificado.' : 'Todavía no hay reseña.'}</p>}
  </div>
}

export function MallDetail() {
  const { id } = useParams()
  const mall = mallById.get(id ?? '')
  return mall ? <MallDetailContent key={mall.id} mall={mall} /> : <Empty title="No encontramos el mall" action={<Link className="button" to="/malls">Volver al catálogo</Link>} />
}

function MallDetailContent({ mall }: { mall: Mall }) {
  const { tour, member, requireMember, refresh, notify } = useTour()
  const [visitOpen, setVisitOpen] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [confirmation, setConfirmation] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const stats = summarize(tour, malls)
  const visits = stats.visits.filter(item => item.mall_id === mall.id)
  const photos = tour.photos.filter(photo => visits.some(visit => visit.id === photo.visit_id))
  const row = stats.rows.find(item => item.mall.id === mall.id)
  const own = tour.reviews.find(review => review.mall_id === mall.id && review.author === member?.user_id)
  const isFavorite = member?.favorite_mall === mall.id
  const isNext = stats.next?.id === mall.id

  function update(action: () => Promise<void>, message: string) {
    requireMember(() => {
      setBusy(true)
      setError('')
      void action().then(async () => { await refresh(); notify(message) }).catch(err => setError(err.message)).finally(() => setBusy(false))
    })
  }

  return <>
    <Link className="text-link back-link" to="/malls"><ArrowLeft size={16} /> Catálogo</Link>
    <div className="detail-grid">
      <figure className="detail-photo"><div><MallImage mall={mall} eager /></div>
        {mall.photo && <figcaption><a href={mall.photo.source} target="_blank" rel="noreferrer">Foto · {mall.photo.credit} <ArrowUpRight size={12} /></a></figcaption>}</figure>
      <div className="detail-intro"><p className="eyebrow"><span className="signal" />{visits.length ? 'Visitado' : isNext ? 'Próximo destino' : 'Pendiente'}</p><h1>{mall.name}</h1>
        <p className="muted"><MapPin size={17} /> {mall.address} · {mall.district}</p>
        <p className="muted">{mall.zone}</p>
        <div className="action-group"><button className="button primary" onClick={() => requireMember(() => setVisitOpen(true))}><Plus size={17} /> Registrar visita</button>
          <a className="button" href={directions(mall)} target="_blank" rel="noreferrer">Cómo llegar <ArrowUpRight size={16} /></a></div>
        <div className="action-group detail-secondary">{visits.length ? <button className="button" disabled={busy} onClick={() => update(() => saveFavorite(member!.user_id, isFavorite ? null : mall.id), isFavorite ? 'Favorito quitado.' : 'Favorito guardado.')}><Star size={16} fill={isFavorite ? 'currentColor' : 'none'} />{isFavorite ? 'Quitar favorito' : 'Marcar como favorito'}</button>
          : <button className="button" disabled={busy} onClick={() => update(() => saveSettings({ next_mall: isNext ? null : mall.id }), isNext ? 'Destino quitado.' : 'Próximo destino guardado.')}>{isNext ? 'Quitar próximo destino' : 'Elegir como próximo destino'}</button>}
          <a className="text-link" href={mall.source} target="_blank" rel="noreferrer">Fuente <ArrowUpRight size={14} /></a></div>
        {error && <p role="alert" className="error">{error}</p>}
      </div>
    </div>
    <section>
      <div className="section-heading"><h2>Las reseñas{row?.pair != null && <small className="pair-note">{numberLabel(row.pair)} / 100 juntos</small>}</h2>
        {visits.length > 0 && <button className="button" onClick={() => requireMember(() => setReviewOpen(true))}>{own ? 'Editar mi reseña' : 'Calificar mall'}</button>}</div>
      {visits.length || own ? <><div className="split-grid">
        <ReviewCard person="Guille" review={row?.guille ?? (member?.name === 'Guille' ? own : undefined)} locked={tour.settings.blind_reviews && member?.name !== 'Guille'} />
        <ReviewCard person="Lu" review={row?.lu ?? (member?.name === 'Lu' ? own : undefined)} locked={tour.settings.blind_reviews && member?.name !== 'Lu'} />
      </div>{own && <button className="text-button delete-link" onClick={() => setConfirmation(true)}>Eliminar mi reseña</button>}</>
      : <Empty title="Todavía no hay notas" action={<span className="muted"><LockKeyhole size={14} /> Se habilitan con la primera visita.</span>} />}
    </section>
    <section><SectionHeader title="Recuerdos de este mall" />
      {!visits.length ? <Empty title="La primera escapada está pendiente" /> : <div className="visit-links">{visits.map(visit => <Link key={visit.id} to={'/album?visita=' + visit.id}><span>{dateLabel(visit.visited_on)}</span><span>{visit.highlight}</span><ChevronRight size={17} /></Link>)}</div>}
      {photos.length > 0 && <div className="memory-grid">{photos.slice(0, 4).map(photo => <Link to={'/album?visita=' + photo.visit_id} className="memory-card" key={photo.id}><PrivatePhoto photo={photo} /><span>{photo.caption || 'Ver salida'}</span></Link>)}</div>}
    </section>
    {visitOpen && <VisitForm initialMall={mall.id} close={() => setVisitOpen(false)} />}
    {reviewOpen && <ReviewForm mall={mall} review={own} close={() => setReviewOpen(false)} />}
    {confirmation && own && <Confirm title="Eliminar mi reseña" description="Se borrarán tus notas y comentarios de este mall." close={() => setConfirmation(false)} confirm={async () => { await deleteReview(mall.id, own.author); await refresh(); notify('Reseña eliminada.') }} />}
  </>
}
