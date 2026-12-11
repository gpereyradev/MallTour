import { ArrowRight, ArrowUpRight, Camera, MapPin, Plus, Sparkles, Star, Ticket, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { dateLabel, daysSince, numberLabel, summarize } from '../domain'
import { malls, mallById } from '../catalog'
import { useTour } from '../tour-context'
import { Empty, MallCard, MallImage, PrivatePhoto, SectionHeader } from '../components/ui'
import coverComic from '../assets/tour-comic.webp'

const featuredMalls = ['mallplaza-comas', 'plaza-norte', 'megaplaza-independencia', 'royal-plaza'].flatMap(id => {
  const mall = mallById.get(id)
  return mall ? [mall] : []
})

export function Home({ addVisit }: { addVisit: () => void }) {
  const { tour } = useTour()
  const stats = summarize(tour, malls)
  const [last] = stats.visits
  const focusMall = stats.next ?? mallById.get('larcomar')

  return <div className="tour-home">
    <section className="comic-hero">
      <div className="hero-copy">
        <p className="hero-route"><MapPin size={15} /> Lima &amp; Callao</p>
        <h1>Mall Tour<span>!</span></h1>
        <p className="hero-byline">Guille <span>&amp;</span> Lu</p>
        <p className="hero-description">{malls.length} malls para recorrer, calificar y recordar juntos.</p>
        <div className="hero-actions">
          <Link className="button primary" to="/malls">Explorar malls <ArrowUpRight size={18} /></Link>
          <button className="button hero-register" onClick={addVisit}><Plus size={17} /> Registrar visita</button>
        </div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <span className="hero-ink" />
        <Sparkles className="hero-sparks" size={38} strokeWidth={1.8} />
        <Star className="hero-star" size={36} strokeWidth={2} />
        <Zap className="hero-zap" size={47} strokeWidth={1.6} />
        <span className="hero-dash" />
        <img className="hero-characters" src={coverComic} alt="" fetchPriority="high" width="960" height="720" />
      </div>
    </section>

    <section className="home-tour-section" aria-label="Estado del tour">
      <SectionHeader title="Nuestro pasaporte" to="/pasaporte" label="Ver sellos y ruleta" />
      <div className="overview-grid">
        <div className="progress-ticket" aria-label="Avance del reto">
          <div className="ticket-main">
            <div className="ticket-top"><span><Ticket size={18} /> Avance del tour</span></div>
            <div className="ticket-progress-label"><div className="percent">{stats.percent}<span>%</span></div><p><strong>{stats.visited.size} de {malls.length}</strong> malls visitados</p></div>
            <div className="ticket-progress" role="progressbar" aria-label="Malls visitados" aria-valuemin={0} aria-valuemax={malls.length} aria-valuenow={stats.visited.size}><span style={{ width: stats.percent + '%' }} /></div>
          </div>
          <div className="ticket-stub"><div><span>Pendientes</span><strong>{stats.pending.length}</strong></div><div><span>Días de tour</span><strong>{stats.start ? daysSince(stats.start) : '—'}</strong></div><div><span>Nota de ambos</span><strong>{numberLabel(stats.mean)}{stats.mean !== null && <small> / 100</small>}</strong></div></div>
        </div>
        {focusMall && <Link to={'/malls/' + focusMall.id} className="cover-feature" aria-label={'Ver ' + focusMall.name}>
          <MallImage mall={focusMall} eager />
          <span className="feature-label"><MapPin size={14} /> {stats.next ? 'Próximo destino' : 'Una idea para la siguiente cita'}</span>
          <div className="cover-content"><div><p>{focusMall.district} · {focusMall.zone}</p><h3>{focusMall.name}</h3></div><span className="cover-link"><ArrowUpRight size={23} /></span></div>
        </Link>}
      </div>
      <div className="status-strip">
        <div><span>Última visita</span>{last ? <><Link to={'/album?visita=' + last.id}>{mallById.get(last.mall_id)?.name ?? 'Salida'}</Link><small>{dateLabel(last.visited_on)}</small></> : <strong>Primera salida por venir</strong>}</div>
        <div><span>Próximo destino</span>{stats.next ? <Link to={'/malls/' + stats.next.id}>{stats.next.name}</Link> : <Link to="/pasaporte" className="subtle-link">Elegir con la ruleta <ArrowRight size={13} /></Link>}</div>
        {stats.favorites.map(({ name, mall }) => <div key={name}><span><i className={'tiny-avatar ' + name.toLowerCase()} />Favorito de {name}</span>{mall ? <Link to={'/malls/' + mall.id}>{mall.name}</Link> : <strong>Por descubrir</strong>}</div>)}
      </div>
    </section>

    <section className="home-malls">
      <SectionHeader title="Empecemos por Lima Norte" to="/malls" label="Ver catálogo" />
      <div className="mall-grid">{featuredMalls.map(mall => <MallCard key={mall.id} mall={mall} visited={stats.visited.has(mall.id)} note={stats.rows.find(row => row.mall.id === mall.id)?.pair} />)}</div>
    </section>
    <section className="home-album">
      <SectionHeader title="Nuestros recuerdos" to="/album" label="Abrir álbum" />
      {tour.photos.length ? <div className="memory-grid">{tour.photos.slice(0, 4).map(photo => <Link to={'/album?visita=' + photo.visit_id} className="memory-card" key={photo.id}><PrivatePhoto photo={photo} /><span>{photo.caption || 'Ver salida'}</span></Link>)}</div>
      : <Empty title="Aquí van nuestras fotos" action={<button className="button" onClick={addVisit}><Camera size={16} /> Registrar la primera salida</button>}>Una foto, una anécdota o eso que siempre nos va a dar risa.</Empty>}
    </section>
  </div>
}
