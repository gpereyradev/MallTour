import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, MapPin } from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Link, useNavigate } from 'react-router-dom'
import { malls } from '../catalog'
import { directions, summarize, zones } from '../domain'
import type { Mall } from '../domain'
import { useTour } from '../tour-context'

const statuses = { pending: 'Pendiente', visited: 'Visitado', favorite: 'Favorito', next: 'Próximo destino' }

export default function MapPage() {
  const { tour } = useTour()
  const [zone, setZone] = useState('')
  const [tilesFailed, setTilesFailed] = useState(false)
  const mapRef = useRef<HTMLDivElement>(null)
  const instance = useRef<L.Map | null>(null)
  const markers = useRef<L.LayerGroup | null>(null)
  const navigate = useNavigate()
  const { visited, favorites, next } = useMemo(() => summarize(tour, malls), [tour])
  const results = useMemo(() => malls.filter(mall => !zone || zone === mall.zone), [zone])
  const activeStatus = (mall: Mall) => next?.id === mall.id ? 'next' : favorites.some(item => item.mall?.id === mall.id) ? 'favorite' : visited.has(mall.id) ? 'visited' : 'pending'

  useEffect(() => {
    if (!mapRef.current) return
    const map = L.map(mapRef.current, { scrollWheelZoom: false, zoomAnimation: false, fadeAnimation: false }).setView([-12.06, -77.02], 11)
    instance.current = map
    let loaded = false
    const layer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    })
    layer.on('tileload', () => { loaded = true; setTilesFailed(false) })
    layer.on('tileerror', () => { if (!loaded) setTilesFailed(true) })
    layer.addTo(map)
    markers.current = L.layerGroup().addTo(map)
    return () => { map.stop(); map.remove(); instance.current = null; markers.current = null }
  }, [])

  useEffect(() => {
    const group = markers.current
    if (!group || !instance.current) return
    group.clearLayers()
    for (const mall of results) {
      if (!mall.location) continue
      const status = next?.id === mall.id ? 'next' : favorites.some(item => item.mall?.id === mall.id) ? 'favorite' : visited.has(mall.id) ? 'visited' : 'pending'
      const icon = L.divIcon({ className: 'map-pin ' + status, html: '', iconSize: [18, 18], iconAnchor: [9, 9] })
      const popup = document.createElement('div')
      const title = document.createElement('strong')
      title.textContent = mall.name
      const body = document.createElement('p')
      body.textContent = mall.address + ' · ' + statuses[status]
      const details = document.createElement('button')
      details.type = 'button'
      details.className = 'map-popup-link'
      details.textContent = 'Ver ficha'
      details.onclick = () => navigate('/malls/' + mall.id)
      const route = document.createElement('a')
      route.href = directions(mall)
      route.target = '_blank'
      route.rel = 'noreferrer'
      route.textContent = 'Cómo llegar'
      popup.append(title, body, details, route)
      L.marker(mall.location, { icon, title: mall.name, alt: mall.name }).bindPopup(popup).addTo(group)
    }
  }, [results, visited, favorites, next, navigate])

  useEffect(() => {
    const coords = results.flatMap(mall => mall.location ? [mall.location] : [])
    if (coords.length) instance.current?.fitBounds(coords, { padding: [28, 28], maxZoom: 14, animate: false })
  }, [results])

  return <>
    <div className="page-intro"><div><h1>Mapa del tour<span>.</span></h1><p>De Lima Norte al Callao, elijan por dónde seguir.</p></div>
      <label className="inline-select"><span className="sr-only">Zona</span><select value={zone} onChange={event => setZone(event.target.value)}><option value="">Todas las zonas</option>{zones.map(item => <option key={item}>{item}</option>)}</select></label>
    </div>
    <div className="map-legend">{Object.entries(statuses).map(([color, name]) => <span key={color}><i className={'map-dot ' + color} />{name}</span>)}</div>
    {tilesFailed && <p className="notice" role="status">El fondo de OpenStreetMap no cargó. Las fichas y las indicaciones siguen disponibles en la lista.</p>}
    <div className="map-view" ref={mapRef} aria-label="Mapa de los malls" />
    <div className="map-list">{results.map(mall => <div key={mall.id}><MapPin size={16} /><Link to={'/malls/' + mall.id}>{mall.name}<small>{mall.address} · {statuses[activeStatus(mall)]}</small></Link><a href={directions(mall)} aria-label={'Cómo llegar a ' + mall.name} target="_blank" rel="noreferrer"><ArrowUpRight size={17} /></a></div>)}</div>
  </>
}
