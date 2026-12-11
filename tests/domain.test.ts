import { test } from 'node:test'
import assert from 'node:assert/strict'
import { daysSince, emptyTour, ranking, score, spend, summarize } from '../src/domain.ts'
import type { Mall, Review, Tour, Visit } from '../src/domain.ts'

const malls: Mall[] = [
  { id: 'a', name: 'A', zone: 'Lima Norte', district: 'Comas', address: '', source: '', location: null },
  { id: 'b', name: 'B', zone: 'Callao', district: 'Callao', address: '', source: '', location: null },
]
const visit: Visit = { id: '1', mall_id: 'a', author: 'g', deleted: false, created_at: '', visited_on: '2026-12-09', food: '', activities: '', highlight: '', anecdote: '', transport: null, meals: null, entertainment: null, would_return: null }
const review: Review = { mall_id: 'a', author: 'g', created_at: '', scores: Array(10).fill(7), opinion: '', best: '', worst: '', overrated: false }

test('calcula avance con malls únicos y gastos con céntimos', () => {
  const tour: Tour = { ...emptyTour, visits: [visit, { ...visit, id: '2', meals: 10.10, transport: 2.20 }] }
  const result = summarize(tour, malls)
  assert.equal(result.percent, 50)
  assert.equal(result.visits.length, 2)
  assert.equal(result.pending[0].id, 'b')
  assert.equal(result.total, 12.30)
  assert.equal(spend(visit), null)
  assert.equal(spend({ ...visit, transport: 0 }), 0)
  assert.equal(daysSince(visit.visited_on, '2026-12-11'), 2)
})

test('la nota conjunta y las categorías solo aparecen con ambas reseñas', () => {
  const tour: Tour = { ...emptyTour, visits: [visit], members: [{ user_id: 'g', name: 'Guille', favorite_mall: null }, { user_id: 'l', name: 'Lu', favorite_mall: null }], reviews: [review] }
  assert.equal(score(review), 70)
  assert.equal(ranking(tour, malls)[0].pair, null)
  tour.reviews.push({ ...review, author: 'l', scores: Array(10).fill(9), overrated: true })
  const [row] = ranking(tour, malls)
  assert.equal(row.pair, 80)
  assert.equal(row.difference, 20)
  assert.equal(row.categories[0], 8)
  assert.equal(row.overrated, 1)
})

test('descarta un próximo destino que ya fue visitado', () => {
  const tour: Tour = { ...emptyTour, visits: [visit], settings: { ...emptyTour.settings, next_mall: 'a' } }
  assert.equal(summarize(tour, malls).next, undefined)
})
