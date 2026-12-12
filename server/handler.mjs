import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const options = { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 }
const hash = value => createHash('sha256').update(value).digest('hex')
const activationPattern = /^[a-zA-Z0-9_-]{24}$/
const tokenPattern = /^[a-zA-Z0-9_-]{43}$/
const uuidPattern = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const uuid = new RegExp('^' + uuidPattern + '$')
const identifier = /^[a-z0-9-]{1,70}$/
const date = /^\d{4}-\d{2}-\d{2}$/
const property = (value, key) => Object.prototype.hasOwnProperty.call(value, key)

class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

function validate(test, message = 'Revisa los datos ingresados.') {
  if (!test) throw new RequestError(400, message)
}

async function readBody(request, limit) {
  if (!request.body) throw new RequestError(400, 'Faltan datos.')
  const chunks = []
  const reader = request.body.getReader()
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      throw new RequestError(413, 'El archivo es demasiado grande.')
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks)
}

async function readJson(request) {
  const bytes = await readBody(request, 36000)
  try {
    const data = JSON.parse(bytes.toString('utf8'))
    validate(data && typeof data === 'object' && !Array.isArray(data))
    return data
  } catch {
    throw new RequestError(400, 'Los datos enviados tienen un formato inválido.')
  }
}

function equalDigest(left, right) {
  if (!right || left.length !== right.length) return false
  return timingSafeEqual(Buffer.from(left), Buffer.from(right))
}

async function passwordDigest(password, salt) {
  const result = await derive(password, salt, 64, options)
  return result.toString('hex')
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  return salt + ':' + await passwordDigest(password, salt)
}

function visitFields(value) {
  validate(typeof value.visited_on === 'string' && date.test(value.visited_on))
  for (const field of ['food', 'activities', 'highlight', 'anecdote']) {
    validate(typeof value[field] === 'string' && [...value[field]].length <= 3000)
  }
  for (const field of ['transport', 'meals', 'entertainment']) {
    const cost = value[field]
    validate(cost === null || (typeof cost === 'number' && Number.isFinite(cost) && cost >= 0 && cost <= 99999999.99))
  }
  validate(value.would_return === null || typeof value.would_return === 'boolean')
  return [value.visited_on, value.food, value.activities, value.transport, value.meals, value.entertainment, value.highlight, value.anecdote, value.would_return]
}

export function createHandler(query, allowedOrigin) {
  function send(data, status = 200) {
    return Response.json(data, { status })
  }

  async function login(request, activating) {
    const { profile, email, password, code } = await readJson(request)
    const address = typeof email === 'string' ? email.trim().toLowerCase() : ''
    const useEmail = !activating && email !== undefined
    validate(useEmail ? address.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) : ['Guille', 'Lu'].includes(profile))
    validate(typeof password === 'string' && Buffer.byteLength(password) <= 256)
    if (activating) {
      validate(password.length >= 12 && typeof code === 'string' && activationPattern.test(code),
        'Usa tu código de activación y una contraseña de al menos 12 caracteres.')
    }
    const [member] = await query(
      `update mall_tour.members
       set failures = case when failures_window < now() - interval '10 minutes' then 1 else failures + 1 end,
           failures_window = case when failures_window < now() - interval '10 minutes' then now() else failures_window end
       where (($2 and email = $1) or (not $2 and email is null and name = $1))
         and (failures < 12 or failures_window < now() - interval '10 minutes')
       returning user_id, password_hash, activation_hash, activation_expires_at > now() as activation_valid`, [useEmail ? address : profile, useEmail],
    )
    const invalid = new RequestError(401, activating ? 'El código de activación es inválido, venció o ya se usó.' : 'Revisa tu correo y contraseña. Si hiciste varios intentos, vuelve a probar en unos minutos.')
    if (!member) throw invalid
    const token = randomBytes(32).toString('base64url')
    if (activating) {
      const digest = hash(code)
      if (member.password_hash || !member.activation_valid || !equalDigest(digest, member.activation_hash)) throw invalid
      const passwordHash = await hashPassword(password)
      const [created] = await query(
        `with activated as (
           update mall_tour.members
           set password_hash = $2, activation_hash = null, activation_expires_at = null, failures = 0
           where user_id = $1 and password_hash is null and email is null and activation_hash = $3 and activation_expires_at > now()
           returning user_id
         )
         insert into mall_tour.sessions (member_id, token_hash)
         select user_id, $4 from activated returning member_id`, [member.user_id, passwordHash, digest, hash(token)],
      )
      if (!created) throw invalid
    } else {
      const [salt, stored] = member.password_hash?.split(':') ?? ['00000000000000000000000000000000', '']
      const digest = await passwordDigest(password, salt)
      if (!equalDigest(digest, stored)) throw invalid
      await query(
        `with reset_member as (
           update mall_tour.members set failures = 0 where user_id = $1 returning user_id
         ), expired as (
           delete from mall_tour.sessions where member_id = $1 and expires_at <= now()
         )
         insert into mall_tour.sessions (member_id, token_hash)
         select user_id, $2 from reset_member`, [member.user_id, hash(token)],
      )
    }
    return send({ user: member.user_id, token })
  }

  async function authenticate(request) {
    const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
    if (!token || !tokenPattern.test(token)) throw new RequestError(401, 'Entra a tu cuenta para continuar.')
    const tokenHash = hash(token)
    const [session] = await query(
      'select member_id from mall_tour.sessions where token_hash = $1 and expires_at > now()', [tokenHash],
    )
    if (!session) throw new RequestError(401, 'La sesión venció. Vuelve a entrar.')
    return { user: session.member_id, tokenHash }
  }

  async function getTour(user) {
    const [{ tour }] = await query(
      `select jsonb_build_object(
         'members', (select jsonb_agg(jsonb_build_object('user_id', user_id, 'name', name, 'favorite_mall', favorite_mall) order by name) from mall_tour.members),
         'settings', (select to_jsonb(s) - 'id' from mall_tour.settings s where id),
         'visits', (select coalesce(jsonb_agg(to_jsonb(v) order by visited_on desc, created_at desc), '[]'::jsonb) from mall_tour.visits v),
         'reviews', (select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) from mall_tour.reviews r where
           r.author = $1 or (select not blind_reviews from mall_tour.settings where id)
           or exists (select 1 from mall_tour.reviews mine where mine.author = $1 and mine.mall_id = r.mall_id)),
         'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'visit_id', visit_id, 'author', author, 'path', path, 'caption', caption, 'created_at', created_at) order by created_at desc), '[]'::jsonb) from mall_tour.photos)
       ) as tour`, [user],
    )
    return send(tour)
  }

  async function route(request, url) {
    const { pathname, searchParams } = url
    const method = request.method
    if (pathname === '/health' && method === 'GET') {
      await query('select id from mall_tour.settings where id', [])
      return send({ status: 'ok' })
    }
    if (pathname === '/auth/activate' && method === 'POST') return login(request, true)
    if (pathname === '/auth/sign-in' && method === 'POST') return login(request, false)

    const { user, tokenHash } = await authenticate(request)
    if (pathname === '/auth/session' && method === 'GET') return send({ user })
    if (pathname === '/auth/session' && method === 'DELETE') {
      await query('delete from mall_tour.sessions where token_hash = $1', [tokenHash])
      return send({})
    }
    if (pathname === '/tour' && method === 'GET') return getTour(user)
    if (pathname === '/settings' && method === 'PATCH') {
      const value = await readJson(request)
      const keys = ['start_date', 'next_mall', 'blind_reviews'].filter(key => property(value, key))
      validate(keys.length && keys.length === Object.keys(value).length)
      if (property(value, 'start_date')) validate(value.start_date === null || (typeof value.start_date === 'string' && date.test(value.start_date)))
      if (property(value, 'next_mall')) validate(value.next_mall === null || (typeof value.next_mall === 'string' && identifier.test(value.next_mall)))
      if (property(value, 'blind_reviews')) validate(typeof value.blind_reviews === 'boolean')
      await query('update mall_tour.settings set ' + keys.map((key, i) => key + ' = $' + (i + 1)).join(', ') + ' where id', keys.map(key => value[key]))
      return send({})
    }
    if (pathname === '/favorite' && method === 'PATCH') {
      const { mallId } = await readJson(request)
      validate(mallId === null || (typeof mallId === 'string' && identifier.test(mallId)))
      await query('update mall_tour.members set favorite_mall = $2 where user_id = $1', [user, mallId])
      return send({})
    }
    if (pathname === '/visits' && method === 'POST') {
      const value = await readJson(request)
      validate(typeof value.mall_id === 'string' && identifier.test(value.mall_id))
      const fields = visitFields(value)
      const [visit] = await query(
        `insert into mall_tour.visits
         (author, mall_id, visited_on, food, activities, transport, meals, entertainment, highlight, anecdote, would_return)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`, [user, value.mall_id, ...fields],
      )
      return send(visit, 201)
    }
    const visitPath = pathname.match(new RegExp('^/visits/(' + uuidPattern + ')(/photos)?$'))
    if (visitPath) {
      const [, id, photos] = visitPath
      if (!photos && method === 'PATCH') {
        const fields = visitFields(await readJson(request))
        const [visit] = await query(
          `update mall_tour.visits set visited_on = $2, food = $3, activities = $4, transport = $5, meals = $6,
           entertainment = $7, highlight = $8, anecdote = $9, would_return = $10 where id = $1 returning id`, [id, ...fields],
        )
        if (!visit) throw new RequestError(404, 'La visita ya no está disponible.')
        return send(visit)
      }
      if (!photos && method === 'DELETE') {
        await query('delete from mall_tour.visits where id = $1', [id])
        return send({})
      }
      if (photos && method === 'POST') {
        const caption = searchParams.get('caption') ?? ''
        validate([...caption].length <= 400 && request.headers.get('content-type') === 'image/jpeg')
        const bytes = await readBody(request, 3145728)
        validate(bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 && bytes.at(-2) === 255 && bytes.at(-1) === 217,
          'El archivo debe ser una foto JPEG.')
        const [photo] = await query(
          `insert into mall_tour.photos (visit_id, author, caption, image)
           select id, $2, $3, decode($4, 'base64') from mall_tour.visits where id = $1 returning id`,
          [id, user, caption, bytes.toString('base64')],
        )
        if (!photo) throw new RequestError(404, 'La visita ya no está disponible.')
        return send(photo, 201)
      }
    }
    const reviewPath = pathname.match(/^\/reviews\/([a-z0-9-]{1,70})$/)
    if (reviewPath && method === 'PUT') {
      const [, mall] = reviewPath
      const { scores, opinion, best, worst, overrated } = await readJson(request)
      validate(Array.isArray(scores) && scores.length === 10 && scores.every(score => Number.isInteger(score) && score >= 1 && score <= 10)
        && [opinion,best,worst].every(value => typeof value === 'string')
        && [...opinion].length <= 4000 && [...best].length <= 1500 && [...worst].length <= 1500
        && (overrated === null || typeof overrated === 'boolean'))
      const [row] = await query(
        `insert into mall_tour.reviews (mall_id, author, scores, opinion, best, worst, overrated)
         select $1, $2, $3::smallint[], $4, $5, $6, $7
         where exists (select 1 from mall_tour.visits where mall_id = $1)
         on conflict (mall_id, author) do update set scores = excluded.scores, opinion = excluded.opinion,
         best = excluded.best, worst = excluded.worst, overrated = excluded.overrated returning mall_id`,
        [mall, user, '{' + scores.join(',') + '}', opinion, best, worst, overrated],
      )
      if (!row) throw new RequestError(409, 'Registra una visita a este mall primero.')
      return send({})
    }
    if (reviewPath && method === 'DELETE') {
      await query('delete from mall_tour.reviews where mall_id = $1 and author = $2', [reviewPath[1], user])
      return send({})
    }
    const id = pathname.startsWith('/photos/') ? pathname.slice(8) : ''
    if (uuid.test(id)) {
      if (method === 'GET') {
        const [photo] = await query("select encode(image, 'base64') as data from mall_tour.photos where id = $1", [id])
        if (!photo) throw new RequestError(404, 'La foto ya no está disponible.')
        return new Response(Buffer.from(photo.data, 'base64'), { headers: { 'Content-Type': 'image/jpeg', 'Content-Disposition': 'inline' } })
      }
      if (method === 'PATCH') {
        const { caption } = await readJson(request)
        validate(typeof caption === 'string' && [...caption].length <= 400)
        const [photo] = await query('update mall_tour.photos set caption = $3 where id = $1 and author = $2 returning id', [id, user, caption])
        if (!photo) throw new RequestError(404, 'La foto ya no está disponible para editar.')
        return send({})
      }
      if (method === 'DELETE') {
        const [photo] = await query('delete from mall_tour.photos where id = $1 and author = $2 returning id', [id, user])
        if (!photo) throw new RequestError(404, 'La foto ya no está disponible para eliminar.')
        return send({})
      }
    }
    throw new RequestError(404, 'No encontramos esta opción.')
  }

  return async request => {
    const origin = request.headers.get('origin')
    const headers = {
      'Cache-Control': 'no-store',
      Vary: 'Origin',
      'X-Content-Type-Options': 'nosniff',
      ...(origin === allowedOrigin ? {
        'Access-Control-Allow-Origin': allowedOrigin,
        'Access-Control-Allow-Headers': 'authorization, content-type',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      } : {}),
    }
    let response
    try {
      if (origin && origin !== allowedOrigin) throw new RequestError(403, 'Origen no autorizado.')
      response = request.method === 'OPTIONS'
        ? new Response(null, { status: 204 })
        : await route(request, new URL(request.url))
    } catch (err) {
      const invalidData = ['22003', '22007', '22008', '23502', '23503', '23514'].includes(err?.code)
      const status = err instanceof RequestError ? err.status : invalidData ? 400 : 500
      if (status === 500) console.error('Mall Tour request failed', err?.code ?? err?.name)
      response = send({ message: err instanceof RequestError ? err.message : invalidData ? 'Revisa los datos ingresados.' : 'No pudimos guardar o cargar los datos. Prueba de nuevo.' }, status)
    }
    for (const [key, value] of Object.entries(headers)) response.headers.set(key, value)
    return response
  }
}
