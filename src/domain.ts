export const zones = ['Lima Norte', 'Lima Sur', 'Lima Este', 'Lima Centro', 'Lima Moderna', 'Callao'] as const
export type Zone = typeof zones[number]
export const people = ['Guille', 'Lu'] as const
export type Person = typeof people[number]

export const categories = [
  'Estética y decoración', 'Tamaño', 'Variedad de tiendas', 'Patio de comidas', 'Precios',
  'Entretenimiento', 'Limpieza', 'Comodidad', 'Accesibilidad', 'Ambiente para una cita',
] as const

export type Mall = {
  id: string; name: string; zone: Zone; district: string; address: string
  location: [number, number] | null
  source: string; photo?: { url: string; source: string; credit: string }
}

export type Member = { user_id: string; name: Person; favorite_mall: string | null }
export type Settings = { start_date: string | null; next_mall: string | null; blind_reviews: boolean }
export type VisitInput = {
  mall_id: string; visited_on: string; food: string; activities: string; transport: number | null;
  meals: number | null; entertainment: number | null; highlight: string; anecdote: string; would_return: boolean | null
}
export type Visit = VisitInput & { id: string; author: string; deleted: boolean; created_at: string }
export type ReviewInput = { mall_id: string; scores: number[]; opinion: string; best: string; worst: string; overrated: boolean | null }
export type Review = ReviewInput & { author: string; created_at: string }
export type Photo = { id: string; visit_id: string; author: string; path: string; caption: string; created_at: string }
export type Tour = { members: Member[]; settings: Settings; visits: Visit[]; reviews: Review[]; photos: Photo[] }

export const emptyTour: Tour = {
  members: [], settings: { start_date: null, next_mall: null, blind_reviews: true },
  visits: [], reviews: [], photos: [],
}

const dateFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' })
const fullDate = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeZone: 'UTC' })
const monthFormatter = new Intl.DateTimeFormat('es-PE', { month: 'short', timeZone: 'UTC' })
const currency = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 })
export const today = () => dateFormatter.format(new Date())
export const dateLabel = (date: string) => fullDate.format(new Date(date + 'T12:00:00Z'))
export const monthLabel = (date: string) => monthFormatter.format(new Date(date + 'T12:00:00Z')).replace('.', '')
export const daysSince = (date: string, end = today()) => Math.max(0, Math.round((Date.parse(end) - Date.parse(date)) / 86400000))
export const soles = (value: number) => currency.format(value)
export const numberLabel = (value: number | null, decimal = 1) => value === null ? '—' : new Intl.NumberFormat('es-PE', { maximumFractionDigits: decimal }).format(value)
export const average = (values: number[]) => values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : null
export const score = (review: Review) => review.scores.reduce((sum, n) => sum + n, 0)
export const spend = (visit: Visit) => {
  const items = [visit.transport, visit.meals, visit.entertainment]
  return items.every(item => item === null) ? null : items.reduce<number>((sum, n) => sum + Math.round((n ?? 0) * 100), 0) / 100
}
export const directions = (mall: Mall) => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(mall.name + ', ' + mall.address + ', ' + mall.district + ', Perú')
export const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-PE')

export function ranking(tour: Tour, malls: Mall[]) {
  const visits = new Set(tour.visits.map(visit => visit.mall_id))
  return malls.flatMap(mall => {
    if (!visits.has(mall.id)) return []
    const reviews = tour.reviews.filter(review => review.mall_id === mall.id)
    const guille = reviews.find(review => review.author === tour.members.find(member => member.name === 'Guille')?.user_id)
    const lu = reviews.find(review => review.author === tour.members.find(member => member.name === 'Lu')?.user_id)
    const both = guille && lu ? [guille, lu] : []
    return [{
      mall, guille, lu, pair: average(both.map(score)),
      categories: categories.map((_, index) => average(both.map(review => review.scores[index]))),
      difference: guille && lu ? Math.abs(score(guille) - score(lu)) : null,
      overrated: both.length && both.every(review => review.overrated !== null) ? both.filter(review => review.overrated).length : null,
    }]
  })
}

export function summarize(tour: Tour, malls: Mall[]) {
  const visited = new Set(tour.visits.map(visit => visit.mall_id))
  const pending = malls.filter(mall => !visited.has(mall.id))
  const rows = ranking(tour, malls)
  const shared = rows.flatMap(row => row.pair === null ? [] : [row.pair])
  const visits = [...tour.visits].sort((a, b) => b.visited_on.localeCompare(a.visited_on) || b.created_at.localeCompare(a.created_at))
  const start = tour.settings.start_date ?? visits.at(-1)?.visited_on ?? null
  const expenses = visits.flatMap(visit => {
    const value = spend(visit)
    return value === null ? [] : [value]
  })
  const area = zones.map(zone => {
    const all = malls.filter(mall => mall.zone === zone)
    return { zone, all: all.length, visited: all.filter(mall => visited.has(mall.id)).length }
  })
  const favorites = people.map(name => {
    const member = tour.members.find(item => item.name === name)
    const top = rows.flatMap(row => {
      const review = name === 'Guille' ? row.guille : row.lu
      return review ? [{ mall: row.mall, points: score(review) }] : []
    }).sort((a, b) => b.points - a.points)
    return { name, mall: malls.find(mall => mall.id === member?.favorite_mall && visited.has(mall.id)) ?? top[0]?.mall }
  })
  return {
    visited, pending, rows, visits, start, area, favorites, expenses,
    next: pending.find(mall => mall.id === tour.settings.next_mall),
    percent: malls.length ? Math.round(visited.size / malls.length * 100) : 0,
    mean: average(shared),
    total: expenses.reduce((sum, n) => sum + Math.round(n * 100), 0) / 100,
  }
}
