import { createClient } from '@supabase/supabase-js'
import type { Member, Person, Photo, Review, ReviewInput, Settings, Tour, Visit, VisitInput } from './domain'
import { api, apiUrl, downloadNeonPhoto, neonSignIn, neonSignOut, observeNeonSession, uploadNeonPhoto } from './neon-backend'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined
const supabase = url && key ? createClient(url, key) : null
export const neonEnabled = Boolean(import.meta.env.VITE_MALL_TOUR_API_URL || (apiUrl && !supabase))
export const backendConfigured = neonEnabled || Boolean(supabase)
const bucketName = 'mall-tour-memories'

function client() {
  if (!supabase) throw new Error('El espacio privado todavía no está configurado.')
  return supabase
}

function expectSuccess<T>(response: { data: T; error: { message: string } | null }): T {
  if (response.error) throw new Error(response.error.message)
  return response.data
}

export function observeSession(listener: (user: string) => void) {
  if (neonEnabled) return observeNeonSession(listener)
  if (!supabase) return
  const { data } = supabase.auth.onAuthStateChange((_, session) => listener(session?.user.id ?? ''))
  return () => data.subscription.unsubscribe()
}

export async function signIn(credentials: { email: string; profile: Person; password: string; code?: string }) {
  if (neonEnabled) return neonSignIn(credentials.profile, credentials.password, credentials.code)
  const { error } = await client().auth.signInWithPassword({ email: credentials.email, password: credentials.password })
  if (error) throw new Error('Revisa el correo y la contraseña e inténtalo de nuevo.')
}

export async function signOut() {
  if (neonEnabled) return neonSignOut()
  const { error } = await client().auth.signOut()
  if (error) throw new Error(error.message)
}

function photoPath(path: string) {
  return '/photos/' + encodeURIComponent(path.split('/').at(-1)?.replace(/\.jpg$/, '') ?? '')
}

export async function getTour(): Promise<Tour> {
  if (neonEnabled) return api<Tour>('/tour')
  const db = client()
  const members = expectSuccess(await db.from('tour_members').select('*')) as Member[]
  if (!members.length) throw new Error('Esta cuenta no pertenece al espacio privado de Guille y Lu.')
  const [settings, visits, reviews, photos] = await Promise.all([
    db.from('tour_settings').select('start_date,next_mall,blind_reviews').single(),
    db.from('visits').select('*').eq('deleted', false).order('visited_on', { ascending: false }),
    db.from('reviews').select('*'),
    db.from('memory_photos').select('*,visits!inner(deleted)').eq('visits.deleted', false).order('created_at', { ascending: false }),
  ])
  return {
    members, settings: expectSuccess(settings) as Settings, visits: expectSuccess(visits) as Visit[],
    reviews: expectSuccess(reviews) as Review[],
    photos: (expectSuccess(photos) as (Photo & { visits: unknown })[]).map(({ visits: _, ...photo }) => photo),
  }
}

export async function saveSettings(update: Partial<Settings>) {
  if (neonEnabled) return api<void>('/settings', 'PATCH', update)
  expectSuccess(await client().from('tour_settings').update(update).eq('id', true).select('id').single())
}
export async function saveFavorite(user: string, mallId: string | null) {
  if (neonEnabled) return api<void>('/favorite', 'PATCH', { mallId })
  expectSuccess(await client().from('tour_members').update({ favorite_mall: mallId }).eq('user_id', user).select('user_id').single())
}
export async function saveVisit(value: VisitInput, id?: string): Promise<string> {
  if (neonEnabled) {
    const saved = await api<{ id: string }>(id ? '/visits/' + id : '/visits', id ? 'PATCH' : 'POST', value)
    return saved.id
  }
  const { mall_id, ...details } = value
  const table = client().from('visits')
  const request = id ? table.update(details).eq('id', id) : table.insert({ mall_id, ...details })
  const saved = expectSuccess(await request.select('id').single())
  if (!saved) throw new Error('La visita ya no está disponible.')
  return saved.id
}
export async function saveReview(value: ReviewInput, author: string) {
  if (neonEnabled) return api<void>('/reviews/' + encodeURIComponent(value.mall_id), 'PUT', value)
  expectSuccess(await client().from('reviews').upsert({ ...value, author }, { onConflict: 'mall_id,author' }).select('mall_id').single())
}
export async function deleteReview(mallId: string, author: string) {
  if (neonEnabled) return api<void>('/reviews/' + encodeURIComponent(mallId), 'DELETE')
  expectSuccess(await client().from('reviews').delete().eq('mall_id', mallId).eq('author', author))
}
export async function saveCaption(photo: Photo, caption: string) {
  if (neonEnabled) return api<void>(photoPath(photo.path), 'PATCH', { caption })
  expectSuccess(await client().from('memory_photos').update({ caption }).eq('id', photo.id).select('id').single())
}
export async function deletePhoto(photo: Photo) {
  if (neonEnabled) return api<void>(photoPath(photo.path), 'DELETE')
  const db = client()
  expectSuccess(await db.storage.from(bucketName).remove([photo.path]))
  expectSuccess(await db.from('memory_photos').delete().eq('id', photo.id))
}
export async function cleanupArchived() {
  if (neonEnabled) return
  const db = client()
  const result = await db.from('memory_photos').select('*,visits!inner(deleted)').eq('visits.deleted', true)
  const photos = expectSuccess(result) as Photo[]
  await Promise.all(photos.map(deletePhoto))
  expectSuccess(await db.rpc('purge_archived_visits'))
}
export async function deleteVisit(id: string) {
  if (neonEnabled) return api<void>('/visits/' + id, 'DELETE')
  expectSuccess(await client().rpc('archive_visit', { target_visit: id }))
}

export async function getPhoto(photo: Pick<Photo, 'path'>) {
  if (neonEnabled) return downloadNeonPhoto(photoPath(photo.path))
  const blob = expectSuccess(await client().storage.from(bucketName).download(photo.path))
  if (!blob) throw new Error('La foto no está disponible.')
  return blob
}

async function convertPhoto(file: File) {
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('No pudimos abrir esa imagen. Prueba con JPG, PNG o WebP.') })
  try {
    const ratio = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('No pudimos preparar la foto.')
    ctx.fillStyle = '#f7f5eb'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob)
      else reject(new Error('No pudimos convertir la foto.'))
    }, 'image/jpeg', .87))
  } finally {
    bitmap.close()
  }
}

export async function uploadPhoto(visitId: string, file: File, caption: string) {
  const blob = await convertPhoto(file)
  if (neonEnabled) return uploadNeonPhoto(visitId, blob, caption)
  const db = client()
  const id = crypto.randomUUID()
  const photo = expectSuccess(await db.from('memory_photos').insert({ id, visit_id: visitId, caption }).select('*').single()) as Photo
  const result = await db.storage.from(bucketName).upload(photo.path, blob, { contentType: 'image/jpeg', upsert: false })
  if (result.error) {
    // Keep metadata after an ambiguous network failure so a completed upload stays reachable.
    if (Number(result.error.statusCode) >= 400 && Number(result.error.statusCode) < 500) {
      await db.from('memory_photos').delete().eq('id', id)
    }
    throw new Error(result.error.message)
  }
}

export function downloadFile(value: Blob, name: string) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(value)
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function makeBackup(tour: Tour, includePhotos: boolean) {
  const images: { id: string; filename: string; data: string }[] = []
  for (const photo of includePhotos ? tour.photos : []) {
    const blob = await getPhoto(photo)
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('No se pudo leer una de las fotos.'))
      reader.readAsDataURL(blob)
    })
    images.push({ id: photo.id, filename: photo.id + '.jpg', data })
  }
  return new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), ...tour, images }, null, 2)], { type: 'application/json' })
}
