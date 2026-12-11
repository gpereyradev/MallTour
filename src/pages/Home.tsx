import { ArrowDownRight, ArrowRight, Camera, MapPin, Plus, Ticket } from 'lucide-react'
import { Link } from 'react-router-dom'
import { dateLabel, daysSince, numberLabel, summarize } from '../domain'
import { malls, mallById } from '../catalog'
import { useTour } from '../tour-context'
import { Empty, MallCard, MallImage, PrivatePhoto, SectionHeader } from '../components/ui'

export function Home({ addVisit }: { addVisit: () => void }) {
  const { tour } = useTour()
  const stats = summarize(tour, malls)
  const [last] = stats.visits
  const cover = mallById.get('larcomar')
  const featured = ['mallplaza-comas', 'plaza-norte', 'megaplaza-independencia'].flatMap(id => {
    const mall = mallById.get(id)
    return mall ? [mall] : []
  })
  return <>
    <div className="page-intro home-intro"><div><p className="eyebrow"><span className="signal" /> Pasaporte de pareja</p><h1>Nuestro Mall Tour<span>.</span></h1><p>Lima, Callao y una cita a la vez.</p></div><button className="button primary home-add" onClick={addVisit}><Plus size={17} /> Registrar visita</button></div>
    <div className="overview-grid">
      <section className="progress-ticket" aria-label="Avance del reto">
        <div className="ticket-main">
          <div className="ticket-top"><span><Ticket size={17} /> El reto</span><ArrowDownRight size={21} strokeWidth={1.3} /></div>
          <div className="percent">{stats.percent}<span>%</span></div>
          <div className="ticket-progress"><span style={{ width: stats.percent + '%' }} /></div>
          <p><strong>{stats.visited.size} de {malls.length}</strong> malls visitados</p>
        </div>
        <div className="ticket-stub"><div><span>Pendientes</span><strong>{stats.pending.length}</strong></div><div><span>Días de tour</span><strong>{stats.start ? daysSince(stats.start) : '—'}</strong></div><div><span>Nota de ambos</span><strong>{numberLabel(stats.mean)}{stats.mean !== null && <small> / 100</small>}</strong></div></div>
      </section>
      <section className="cover-feature" aria-label="Foto de Larcomar">
        {cover && <MallImage mall={cover} eager />}
        <div className="cover-content"><div><p><MapPin size={13} /> Miraflores · Lima Moderna</p><h2>Larcomar</h2></div><Link to="/malls/larcomar" className="cover-link" aria-label="Ver Larcomar"><ArrowRight size={22} /></Link></div>
      </section>
    </div>
    <section className="status-strip" aria-label="Estado del tour">
      <div><span>Última visita</span>{last ? <><Link to={'/album?visita=' + last.id}>{mallById.get(last.mall_id)?.name ?? 'Salida'}</Link><small>{dateLabel(last.visited_on)}</small></> : <strong>Primera salida por venir</strong>}</div>
      <div><span>Próximo destino</span>{stats.next ? <Link to={'/malls/' + stats.next.id}>{stats.next.name}</Link> : <Link to="/pasaporte" className="subtle-link">Elegir con la ruleta <ArrowRight size={13} /></Link>}</div>
      {stats.favorites.map(({ name, mall }) => <div key={name}><span><i className={'tiny-avatar ' + name.toLowerCase()} />Favorito de {name}</span>{mall ? <Link to={'/malls/' + mall.id}>{mall.name}</Link> : <strong>Por descubrir</strong>}</div>)}
    </section>
    <section className="home-malls"><SectionHeader title="Para empezar por Lima Norte" to="/malls" label="Ver catálogo" />
      <div className="mall-grid">{featured.map(mall => <MallCard key={mall.id} mall={mall} visited={stats.visited.has(mall.id)} note={stats.rows.find(row => row.mall.id === mall.id)?.pair} />)}</div>
    </section>
    <section><SectionHeader title="Nuestros recuerdos" to="/album" label="Abrir álbum" />
      {tour.photos.length ? <div className="memory-grid">{tour.photos.slice(0, 4).map(photo => <Link to={'/album?visita=' + photo.visit_id} className="memory-card" key={photo.id}><PrivatePhoto photo={photo} /><span>{photo.caption || 'Ver salida'}</span></Link>)}</div>
      : <Empty title="Aquí van nuestras fotos" action={<button className="button" onClick={addVisit}><Camera size={16} /> Registrar la primera salida</button>}>Una foto, una anécdota o eso que siempre nos va a dar risa.</Empty>}
    </section>
  </>
}
