import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Camera, Check, Compass, Dice5, Flag, LockKeyhole, MapPin, Stamp, Ticket, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { malls, mallById } from '../catalog'
import { average, categories, dateLabel, monthLabel, numberLabel, score, soles, spend, summarize, today } from '../domain'
import type { Mall, Tour, Visit } from '../domain'
import { saveSettings } from '../backend'
import { useTour } from '../tour-context'
import { Empty, MallImage, PrivatePhoto, SectionHeader } from '../components/ui'

type Row = ReturnType<typeof summarize>['rows'][number]
const rankModes = [
  { key: 'pair', title: 'De la pareja', label: '/ 100', value: (row: Row) => row.pair },
  { key: 'guille', title: 'Guille', label: '/ 100', value: (row: Row) => row.guille ? score(row.guille) : null },
  { key: 'lu', title: 'Lu', label: '/ 100', value: (row: Row) => row.lu ? score(row.lu) : null },
  { key: 'date', title: 'Para una cita', label: '/ 10', value: (row: Row) => row.categories[9] },
  { key: 'food', title: 'Patio de comidas', label: '/ 10', value: (row: Row) => row.categories[3] },
  { key: 'fun', title: 'Entretenimiento', label: '/ 10', value: (row: Row) => row.categories[5] },
  { key: 'value', title: 'Calidad-precio', label: '/ 10', value: (row: Row) => row.categories[4] == null || row.pair == null ? null : (row.categories[4] + row.pair / 10) / 2 },
  { key: 'overrated', title: 'Más sobrevalorado', label: '/ 2 votos', value: (row: Row) => row.overrated === 0 ? null : row.overrated },
]

function compare(tour: Tour) {
  const ranked = summarize(tour, malls).rows
  return ranked.filter(row => row.difference !== null).sort((a, b) => a.difference! - b.difference! || a.mall.name.localeCompare(b.mall.name))
}

export function Ranking() {
  const { tour } = useTour()
  const [key, setKey] = useState('pair')
  const ranked = summarize(tour, malls).rows
  const mode = rankModes.find(item => item.key === key) ?? rankModes[0]
  const rows = ranked.flatMap(row => {
    const value = mode.value(row)
    return value === null ? [] : [{ mall: row.mall, value }]
  }).sort((a, b) => b.value - a.value || a.mall.name.localeCompare(b.mall.name))
  const compared = compare(tour)

  return <>
    <div className="page-intro"><div><h1>El ranking<span>.</span></h1><p>Las notas de Guille y Lu, lado a lado.</p></div></div>
    <div className="chip-row" aria-label="Tipo de ranking">{rankModes.map(item => <button key={item.key} className={'chip' + (mode.key === item.key ? ' selected' : '')} aria-pressed={mode.key === item.key} onClick={() => setKey(item.key)}>{item.title}</button>)}</div>
    {mode.key === 'overrated' && <p className="field-hint">Ordenado por votos en la pregunta «¿Te pareció sobrevalorado?». Aparece cuando ambos respondieron.</p>}
    {mode.key === 'value' && <p className="field-hint">Combina la nota de precios y la nota general, ambas en escala de 10.</p>}
    {rows.length ? <div className="ranking-list">{rows.map(({ mall, value }, index) => <Link to={'/malls/' + mall.id} key={mall.id}><span className="rank-place">{rows.findIndex(row => row.value === value) + 1}</span><div className="rank-image"><MallImage mall={mall} /></div><span><strong>{mall.name}</strong><small>{mall.zone}</small></span><b>{numberLabel(value)} <small>{mode.label}</small></b><ArrowRight size={17} aria-hidden className={index === 0 ? 'ink-accent' : ''} /></Link>)}</div>
    : <Empty title="Todavía no hay notas para este ranking" action={<Link to="/malls" className="button">Ir al catálogo</Link>}>Las tablas se actualizan cuando guardan sus reseñas.</Empty>}
    <section><SectionHeader title="En qué coincidimos" />
      {compared.length ? <div className="split-grid">{[['Mayor coincidencia', compared[0]], ['Mayor diferencia', compared.at(-1)!]].map(([title, item]) => {
        const row = item as Row
        return <Link key={String(title)} to={'/malls/' + row.mall.id} className="panel comparison"><span>{String(title)}</span><strong>{row.mall.name}</strong><small>{numberLabel(row.difference)} puntos de diferencia</small></Link>
      })}</div> : <p className="notice"><LockKeyhole size={14} /> Aparece al tener dos notas para el mismo mall.</p>}
    </section>
  </>
}

export function Passport() {
  const { tour, requireMember, refresh, notify } = useTour()
  const stats = summarize(tour, malls)
  const picks = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [picked, setPicked] = useState<Mall>()
  const [rolling, setRolling] = useState(false)
  const [rotation, setRotation] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const reduceMotion = useReducedMotion()
  useEffect(() => () => clearTimeout(picks.current), [])
  const north = stats.area[0]
  const knownTotal = (visit: Visit) => [visit.transport, visit.meals, visit.entertainment].every(value => value != null)
  const achievements = [
    ['Nuestra primera aventura', 'Visitar el primer mall.', stats.visited.size >= 1, Flag],
    ['Exploradores', 'Visitar cinco malls distintos.', stats.visited.size >= 5, Compass],
    ['Conquistadores de Lima Norte', 'Completar Lima Norte.', north.all > 0 && north.visited === north.all, MapPin],
    ['Críticos profesionales', 'Calificar juntos diez malls.', stats.rows.filter(row => row.pair !== null).length >= 10, Trophy],
    ['Mentes conectadas', 'Obtener exactamente la misma nota sobre 100.', stats.rows.some(row => row.difference === 0), Check],
    ['Polos opuestos', 'Tener una diferencia de 20 puntos o más.', stats.rows.some(row => (row.difference ?? 0) >= 20), Dice5],
    ['Cita económica', 'Registrar todos los gastos y gastar menos de S/30.', stats.visits.some(visit => knownTotal(visit) && spend(visit)! < 30), Ticket],
    ['La gran conquista', 'Visitar todos los malls.', stats.pending.length === 0 && malls.length > 0, Stamp],
  ] as const

  function spin() {
    if (!stats.pending.length || rolling) return
    const index = Math.floor(Math.random() * stats.pending.length)
    const mall = stats.pending[index]
    setRolling(true)
    setPicked(undefined)
    setError('')
    const segments = Math.min(12, stats.pending.length)
    const step = 360 / segments
    const target = (360 - ((index % segments + .5) * step) % 360) % 360
    setRotation(previous => previous + 1440 + ((target - previous % 360 + 360) % 360))
    picks.current = setTimeout(() => { setPicked(mall); setRolling(false) }, reduceMotion ? 0 : 950)
  }

  return <>
    <div className="page-intro"><div><h1>El pasaporte<span>.</span></h1><p>Un sello por mall y una excusa más para salir.</p></div></div>
    <div className="split-grid passport-top">
      <div className="panel roulette"><div className="wheel-frame" aria-hidden><i /><motion.div className="wheel" animate={{ rotate: rotation }} transition={{ duration: reduceMotion ? 0 : .92, ease: [.15, .6, .2, 1] }} /></div>
        <div><h2>¿Adónde vamos?</h2><p>{stats.pending.length ? stats.pending.length + ' destinos pendientes en la ruleta.' : 'Ya visitaron todo el catálogo.'}</p>
          <button className="button primary" onClick={spin} disabled={rolling || !stats.pending.length}><Dice5 size={17} />{rolling ? 'Girando…' : 'Girar la ruleta'}</button></div></div>
      <div className="panel result-panel" aria-live="polite">
        <span className="eyebrow">{picked ? 'Salió en la ruleta' : 'Próximo destino'}</span>
        {picked || stats.next ? <><h2>{(picked ?? stats.next)!.name}</h2><p>{(picked ?? stats.next)!.zone} · {(picked ?? stats.next)!.district}</p>
          <div className="action-group"><Link className="button" to={'/malls/' + (picked ?? stats.next)!.id}>Ver ficha <ArrowRight size={15} /></Link>
            {picked && stats.next?.id !== picked.id && <button className="button primary" disabled={saving || stats.visited.has(picked.id)} onClick={() => requireMember(() => {
              setSaving(true)
              setError('')
              void saveSettings({ next_mall: picked.id }).then(async () => { await refresh(); notify('Próximo destino guardado.'); setPicked(undefined) }).catch(err => setError(err.message)).finally(() => setSaving(false))
            })}>Guardar destino</button>}</div>
        </> : <><h2>Por decidir</h2><p>Giren la ruleta o elijan desde la ficha de un mall.</p></>}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </div>
    <section><SectionHeader title={'Nuestros sellos · ' + stats.visited.size + ' de ' + malls.length} />
      <div className="stamp-grid">{stats.area.map(area => <div className="zone-stamps" key={area.zone}><h3>{area.zone} <span>{area.visited}/{area.all}</span></h3>
        <div>{malls.filter(mall => mall.zone === area.zone).map(mall => <Link key={mall.id} className={stats.visited.has(mall.id) ? 'stamped' : 'unstamped'} to={'/malls/' + mall.id} title={stats.visited.has(mall.id) ? 'Visitado' : 'Pendiente'}><Stamp size={17} />{mall.name}</Link>)}</div></div>)}</div>
    </section>
    <section><SectionHeader title="Logros" /><div className="achievement-grid">{achievements.map(([title, text, earned, Icon]) => <div key={title} className={'achievement panel' + (earned ? ' earned' : '')}><Icon size={21} /><div><h3>{title}</h3><p>{text}</p></div>{earned ? <Check size={17} aria-label="Desbloqueado" /> : <LockKeyhole size={16} aria-label="Pendiente" />}</div>)}</div></section>
  </>
}

function CategoryChart({ tour }: { tour: Tour }) {
  const visited = new Set(tour.visits.map(visit => visit.mall_id))
  const active = tour.reviews.filter(review => visited.has(review.mall_id))
  const byName = (name: string) => active.filter(review => tour.members.find(member => member.name === name)?.user_id === review.author)
  const groups = [byName('Guille'), byName('Lu')]
  return <div className="panel chart-panel"><h2>Notas por categoría</h2><div className="chart-legend"><span>Guille</span><span>Lu</span></div>
    <div className="category-chart">{categories.map((category, i) => <div key={category}><span>{category}</span><div>{groups.map((reviews, group) => {
      const value = average(reviews.map(review => review.scores[i]))
      return <div className={'bar-series s' + group} key={group} aria-label={group === 0 ? 'Guille' : 'Lu'}><i style={{ width: (value ?? 0) * 10 + '%' }} /><b>{numberLabel(value)}</b></div>
    })}</div></div>)}</div>
  </div>
}

export function Stats() {
  const { tour } = useTour()
  const stats = summarize(tour, malls)
  const compared = compare(tour)
  const month = today().slice(0, 7)
  const monthMalls = new Set(stats.visits.filter(visit => visit.visited_on.startsWith(month)).map(visit => visit.mall_id))
  const monthlyFavorite = stats.rows.filter(row => monthMalls.has(row.mall.id) && row.pair !== null).sort((a, b) => b.pair! - a.pair!)[0]
  const evolution = new Map<string, number>()
  const seen = new Set<string>()
  for (const visit of [...stats.visits].reverse()) {
    seen.add(visit.mall_id)
    evolution.set(visit.visited_on.slice(0, 7), seen.size)
  }
  return <>
    <div className="page-intro"><div><h1>El tour en números<span>.</span></h1><p>Lo que gastamos, lo que puntuamos y cuánto falta.</p></div><Link to="/wrapped" className="button">Resumen anual <ArrowRight size={16} /></Link></div>
    <div className="metric-strip">{[['Citas', String(stats.visits.length)], ['Gasto registrado', stats.expenses.length ? soles(stats.total) : '—'], ['Gasto promedio', stats.expenses.length ? soles(average(stats.expenses)!) : '—'], ['Zonas completas', stats.area.filter(area => area.all > 0 && area.visited === area.all).length + ' / ' + stats.area.length]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <p className="field-hint">El promedio usa las salidas que tienen algún gasto registrado.</p>
    <div className="split-grid stats-grid"><CategoryChart tour={tour} /><div className="stat-stack">
      <section className="panel chart-panel"><h2>Avance por zona</h2>{stats.area.map(area => <div className="zone-progress" key={area.zone}><span>{area.zone}</span><div><i style={{ width: (area.all ? 100 * area.visited / area.all : 0) + '%' }} /></div><b>{area.visited}/{area.all}</b></div>)}</section>
      <section className="panel chart-panel"><h2>Favorito del mes</h2>{monthlyFavorite ? <Link className="text-link" to={'/malls/' + monthlyFavorite.mall.id}>{monthlyFavorite.mall.name} · {numberLabel(monthlyFavorite.pair)} / 100 <ArrowRight size={15} /></Link> : <p className="muted">Aparece con la primera reseña de ambos de una salida de este mes.</p>}</section>
    </div></div>
    <div className="split-grid stats-grid">
      <section className="panel chart-panel"><h2>Evolución del reto</h2>{evolution.size ? <div className="evolution">{[...evolution].map(([date, value]) => <div key={date}><b>{value}</b><i style={{ height: (19 + value / malls.length * 78) + 'px' }} /><span>{monthLabel(date + '-01')} {date.slice(2, 4)}</span></div>)}</div> : <p className="muted">Los malls distintos se acumulan desde la primera visita.</p>}</section>
      <section className="panel chart-panel"><h2>Diferencia de opiniones</h2>{compared.length ? <div className="difference">{compared.map(row => <div key={row.mall.id}><Link to={'/malls/' + row.mall.id}>{row.mall.name}</Link><span>{score(row.guille!)} / {score(row.lu!)}</span><b>{row.difference} pts</b></div>)}</div> : <p className="muted">Aquí verán cuánto se parecieron las notas de Guille y Lu.</p>}</section>
    </div>
  </>
}

export function Wrapped() {
  const { tour } = useTour()
  const current = today().slice(0, 4)
  const [year, setYear] = useState(current)
  const [page, setPage] = useState(0)
  const annual = useMemo(() => {
    const visits = tour.visits.filter(visit => visit.visited_on.startsWith(year))
    const ids = new Set(visits.map(visit => visit.id))
    return { visits, photos: tour.photos.filter(photo => ids.has(photo.visit_id)), stats: summarize({ ...tour, visits }, malls) }
  }, [tour, year])
  const years = [...new Set([current, ...tour.visits.map(visit => visit.visited_on.slice(0, 4))])].sort().reverse()
  const favorite = annual.stats.rows.filter(row => row.pair !== null).sort((a, b) => b.pair! - a.pair!)[0]
  const totalPages = 4

  return <>
    <div className="page-intro"><div><h1>Resumen anual<span>.</span></h1><p>Un vistazo a sus salidas, fotos y favoritos.</p></div><label className="inline-select"><span className="sr-only">Año del resumen</span><select value={year} onChange={event => { setYear(event.target.value); setPage(0) }}>{years.map(value => <option key={value}>{value}</option>)}</select></label></div>
    {!annual.visits.length ? <Empty title={'El resumen de ' + year + ' está por escribirse'} action={<Link to="/album" className="button">Abrir álbum</Link>}>Se arma con sus visitas y recuerdos del año.</Empty> :
      <div className="wrapped" data-slide={page}>
        <div className="wrapped-steps">{Array.from({ length: totalPages }, (_, index) => <button key={index} className={index <= page ? 'current' : ''} aria-label={'Ver página ' + (index + 1)} aria-pressed={index === page} onClick={() => setPage(index)} />)}</div>
        <motion.div key={page + year} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="wrapped-body">
          {page === 0 && <><span>Mall Tour · {year}</span><strong>{annual.visits.length}</strong><h2>{annual.visits.length === 1 ? 'cita' : 'citas'} y {annual.stats.visited.size} {annual.stats.visited.size === 1 ? 'mall' : 'malls'} recorridos.</h2></>}
          {page === 1 && <><span>El favorito del año</span><h2>{favorite?.mall.name ?? 'Todavía por decidir'}</h2><p>{favorite ? numberLabel(favorite.pair) + ' / 100 de Guille y Lu' : 'Se calcula con sus dos reseñas.'}</p></>}
          {page === 2 && <><span>Lo que costó el tour</span><h2>{annual.stats.expenses.length ? soles(annual.stats.total) : 'Sin gastos registrados'}</h2><p>{annual.stats.expenses.length} de {annual.visits.length} salidas con gastos anotados.</p></>}
          {page === 3 && <><span>Algunos recuerdos</span>{annual.photos.length ? <div className="wrapped-photos">{annual.photos.slice(0, 4).map(photo => <PrivatePhoto key={photo.id} photo={photo} />)}</div> : <><Camera size={34} /><h2>Aún no subieron fotos</h2></>}<p>Última salida del año · {dateLabel(annual.stats.visits[0].visited_on)} · {mallById.get(annual.stats.visits[0].mall_id)?.name}</p></>}
        </motion.div>
        <div className="wrapped-nav"><button className="button" disabled={page === 0} onClick={() => setPage(page - 1)}><ArrowLeft size={17} /> Atrás</button><span>{page + 1} / {totalPages}</span><button className="button" disabled={page === totalPages - 1} onClick={() => setPage(page + 1)}>Siguiente <ArrowRight size={17} /></button></div>
      </div>}
  </>
}
