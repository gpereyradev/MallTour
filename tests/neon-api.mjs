import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { createHandler, hashPassword } from '../server/handler.mjs'

const origin = 'https://gpereyradev.github.io'
const jpg = new Uint8Array([255, 216, 255, 217])
const visit = {
  mall_id: 'mallplaza-comas', visited_on: '2026-12-11', food: '', activities: '', transport: 11.25,
  meals: null, entertainment: null, highlight: '', anecdote: '', would_return: null,
}
const review = { scores: Array(10).fill(8), opinion: 'Prueba', best: '', worst: '', overrated: null }

test('private tour API supports two independent accounts and a shared album', async () => {
  const db = new PGlite()
  try {
    await db.exec(await readFile(new URL('../server/schema.sql', import.meta.url), 'utf8'))
    const query = async (sql, values) => (await db.query(sql, values)).rows
    const handler = createHandler(query, origin)
    const call = async (path, method = 'GET', data, token, source = origin) => {
      const headers = { Origin: source }
      if (token) headers.Authorization = 'Bearer ' + token
      if (data) headers['Content-Type'] = data === jpg ? 'image/jpeg' : 'application/json'
      return handler(new Request('https://test.invalid' + path, {
        method, headers, body: data === jpg ? jpg : data ? JSON.stringify(data) : undefined,
      }))
    }
    assert.equal((await call('/health')).status, 200)
    const preflight = await call('/tour', 'OPTIONS')
    assert.equal(preflight.status, 204)
    assert.equal(preflight.headers.get('access-control-allow-origin'), origin)
    assert.equal((await call('/tour', 'GET', undefined, undefined, 'https://other.invalid')).status, 403)
    assert.equal((await call('/tour')).status, 401)
    const credentials = {}
    const tokens = {}
    for (const profile of ['Guille', 'Lu']) {
      const code = randomBytes(18).toString('base64url')
      const password = randomBytes(18).toString('base64url')
      const digest = createHash('sha256').update(code).digest('hex')
      await query("update mall_tour.members set activation_hash = $1, activation_expires_at = now() + interval '1 hour' where name = $2", [digest, profile])
      credentials[profile] = { profile, code, password }
      const response = await call('/auth/activate', 'POST', credentials[profile])
      assert.equal(response.status, 200)
      tokens[profile] = (await response.json()).token
      assert.equal((await call('/auth/activate', 'POST', credentials[profile])).status, 401)
    }
    const [guille, lu] = [tokens.Guille, tokens.Lu]
    const readTour = async token => (await call('/tour', 'GET', undefined, token)).json()
    assert.equal((await readTour(guille)).visits.length, 0)
    assert.equal((await call('/reviews/' + visit.mall_id, 'PUT', review, guille)).status, 409)
    const created = await call('/visits', 'POST', visit, guille)
    assert.equal(created.status, 201)
    const visitId = (await created.json()).id
    assert.equal((await readTour(lu)).visits[0].transport, 11.25)
    assert.equal((await call('/visits/' + visitId, 'PATCH', { ...visit, highlight: 'Edición compartida' }, lu)).status, 200)
    assert.equal((await call('/reviews/' + visit.mall_id, 'PUT', review, guille)).status, 200)
    assert.equal((await readTour(lu)).reviews.length, 0)
    assert.equal((await call('/reviews/' + visit.mall_id, 'PUT', review, lu)).status, 200)
    assert.equal((await readTour(lu)).reviews.length, 2)
    assert.equal((await call('/reviews/' + visit.mall_id, 'DELETE', undefined, lu)).status, 200)
    assert.equal((await readTour(guille)).reviews.length, 1)
    assert.equal((await readTour(lu)).reviews.length, 0)
    assert.equal((await call('/settings', 'PATCH', { blind_reviews: false }, lu)).status, 200)
    assert.equal((await readTour(lu)).reviews.length, 1)
    assert.equal((await call('/favorite', 'PATCH', { mallId: visit.mall_id }, lu)).status, 200)
    assert.equal((await readTour(guille)).members.find(member => member.name === 'Lu').favorite_mall, visit.mall_id)
    const upload = await call('/visits/' + visitId + '/photos?caption=Prueba', 'POST', jpg, guille)
    assert.equal(upload.status, 201)
    const path = '/photos/' + (await upload.json()).id
    assert.equal((await call(path)).status, 401)
    const photo = await call(path, 'GET', undefined, lu)
    assert.equal(photo.headers.get('cache-control'), 'no-store')
    assert.deepEqual(new Uint8Array(await photo.arrayBuffer()), jpg)
    assert.equal((await call(path, 'DELETE', undefined, lu)).status, 404)
    assert.equal((await call(path, 'PATCH', { caption: 'Editada' }, guille)).status, 200)
    assert.equal((await readTour(lu)).photos[0].caption, 'Editada')
    assert.equal((await call('/visits/' + visitId, 'DELETE', undefined, lu)).status, 200)
    assert.equal((await call(path, 'GET', undefined, lu)).status, 404)
    assert.equal((await readTour(guille)).visits.length, 0)
    assert.equal((await call('/auth/session', 'DELETE', undefined, guille)).status, 200)
    assert.equal((await call('/auth/session', 'GET', undefined, guille)).status, 401)
    const signedIn = await call('/auth/sign-in', 'POST', credentials.Guille)
    assert.equal(signedIn.status, 200)
    const newToken = (await signedIn.json()).token
    assert.notEqual(newToken, guille)
    assert.equal((await call('/auth/session', 'GET', undefined, newToken)).status, 200)

    const email = 'guille@example.test'
    const password = '654321'
    const passwordHash = await hashPassword(password)
    await query("update mall_tour.members set email = $1, password_hash = $2 where name = 'Guille'", [email, passwordHash])
    const byEmail = await call('/auth/sign-in', 'POST', { email: ' GUILLE@EXAMPLE.TEST ', password })
    assert.equal(byEmail.status, 200)
    const emailSession = await byEmail.json()
    const emailTour = await readTour(emailSession.token)
    assert.equal(emailTour.members.find(member => member.user_id === emailSession.user).name, 'Guille')
    assert.equal(emailTour.members.some(member => 'email' in member || 'password_hash' in member), false)
    assert.equal((await call('/auth/sign-in', 'POST', { email, password: 'wrong' })).status, 401)
    assert.equal((await call('/auth/sign-in', 'POST', { email: 'outside@example.test', password })).status, 401)
    assert.equal((await call('/auth/sign-in', 'POST', { profile: 'Guille', password })).status, 401)
  } finally { await db.close() }
})
