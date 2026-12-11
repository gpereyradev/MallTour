import { expect, test } from '@playwright/test'
import type { BrowserContext, Page } from '@playwright/test'
import { categories } from '../../src/domain'

const transparentPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAwAAAAMCAIAAADZF8uwAAAAF0lEQVQY02P8//8/AyHARFDFqKIBUAQAP6kDFRe44mkAAAAASUVORK5CYII=', 'base64')

function fixture() {
  const primary = { user_id: 'fixture-guille', name: 'Guille', favorite_mall: null as string | null }
  const secondary = { user_id: 'fixture-lu', name: 'Lu', favorite_mall: null as string | null }
  const members = [primary, secondary]
  const settings = { start_date: null, next_mall: null, blind_reviews: true }
  const visits: Record<string, unknown>[] = []
  const reviews: Record<string, unknown>[] = []
  const photos: Record<string, unknown>[] = []
  const images = new Map<string, Buffer>()

  return async (context: BrowserContext) => {
    await context.route('https://tile.openstreetmap.org/**', route => route.fulfill({ body: transparentPng, contentType: 'image/png' }))
    await context.route('https://mall-tour-test.supabase.co/**', async route => {
      const request = route.request()
      const { pathname, searchParams } = new URL(request.url())
      const method = request.method()
      const object = request.headers().accept?.includes('application/vnd.pgrst.object')
      const author = request.headers().authorization?.includes('fixture-lu') ? secondary.user_id : primary.user_id
      const body = () => request.postDataJSON()
      const withShape = (data: unknown[]) => route.fulfill({ json: object ? data[0] : data })
      if (pathname.endsWith('/token')) {
        const data = body()
        const userId = data.email.includes('lu@') ? secondary.user_id : primary.user_id
        return route.fulfill({ json: {
          access_token: userId, refresh_token: 'local-fixture', token_type: 'bearer', expires_in: 3600,
          user: { id: userId, email: data.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-12-01T00:00:00Z' },
        } })
      }
      if (pathname.endsWith('/logout')) return route.fulfill({ status: 204 })
      if (pathname.includes('/storage/v1/object')) {
        const path = pathname.split('mall-tour-memories/').at(-1)!
        if (method === 'POST') {
          const data = request.postDataBuffer()!
          const start = data.indexOf(Buffer.from([0xff, 0xd8, 0xff]))
          const end = data.lastIndexOf(Buffer.from([0xff, 0xd9]))
          images.set(path, data.subarray(start, end + 2))
          return route.fulfill({ json: { Key: path } })
        }
        if (method === 'GET') return route.fulfill({ body: images.get(path) ?? transparentPng, contentType: 'image/jpeg' })
        if (method === 'DELETE') { for (const prefix of body().prefixes) images.delete(prefix); return route.fulfill({ json: [] }) }
      }
      if (pathname.endsWith('/tour_members')) {
        if (method === 'PATCH') Object.assign(members.find(member => member.user_id === author)!, body())
        return withShape(method === 'PATCH' ? members.filter(member => member.user_id === author) : members)
      }
      if (pathname.endsWith('/tour_settings')) {
        if (method === 'PATCH') Object.assign(settings, body())
        return withShape([settings])
      }
      if (pathname.endsWith('/visits')) {
        if (method === 'POST') {
          const visit = { id: 'fixture-visit', deleted: false, created_at: '2026-12-11T11:00:00Z', author, ...body() }
          visits.push(visit)
          return withShape([visit])
        }
        if (method === 'PATCH') {
          Object.assign(visits[0], body())
          return withShape([visits[0]])
        }
        return withShape(visits.filter(visit => !visit.deleted))
      }
      if (pathname.endsWith('/purge_archived_visits')) return route.fulfill({ json: null })
      if (pathname.endsWith('/archive_visit')) {
        const visit = visits.find(visit => visit.id === body().target_visit)
        if (visit) visit.deleted = true
        return route.fulfill({ json: null })
      }
      if (pathname.endsWith('/reviews')) {
        if (method === 'POST') {
          const review = { created_at: '2026-12-11T11:00:00Z', ...body() }
          const index = reviews.findIndex(item => item.author === author && item.mall_id === review.mall_id)
          if (index < 0) reviews.push(review)
          else reviews[index] = review
          return withShape([review])
        }
        if (method === 'DELETE') {
          const index = reviews.findIndex(item => item.author === author && 'eq.' + item.mall_id === searchParams.get('mall_id'))
          if (index >= 0) reviews.splice(index, 1)
          return withShape([])
        }
        return withShape(reviews.filter(review => review.author === author || !settings.blind_reviews
          || reviews.some(mine => mine.mall_id === review.mall_id && mine.author === author)))
      }
      if (pathname.endsWith('/memory_photos')) {
        if (method === 'POST') {
          const data = body()
          const photo = { ...data, author, path: data.visit_id + '/' + author + '/' + data.id + '.jpg', created_at: '2026-12-11T11:00:00Z' }
          photos.push(photo)
          return withShape([photo])
        }
        if (method === 'PATCH') {
          Object.assign(photos[0], body())
          return withShape([photos[0]])
        }
        if (method === 'DELETE') {
          const index = photos.findIndex(photo => 'eq.' + photo.id === searchParams.get('id'))
          if (index >= 0) photos.splice(index, 1)
          return withShape([])
        }
        return withShape(photos.filter(photo => visits.find(visit => visit.id === photo.visit_id)?.deleted === (searchParams.get('visits.deleted') === 'eq.true')))
      }
      return route.fulfill({ status: 501, json: { message: 'Fixture sin ruta ' + pathname } })
    })
  }
}

async function login(page: Page, name: 'guille' | 'lu') {
  await page.goto('/#/')
  await page.locator('.account').click()
  await page.getByLabel('Correo').fill(name + '@example.test')
  await page.getByLabel('Contraseña').fill('fixture-password')
  await page.getByRole('dialog').getByRole('button', { name: 'Entrar' }).click()
  await expect(page.locator('.account')).toHaveText(name === 'guille' ? /Guille/ : /Lu/)
}

test('inicio, tema, filtros, mapa y ruleta en anchos de celular y escritorio', async ({ page, context }) => {
  await fixture()(context)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/#/')
  await expect(page.getByRole('heading', { name: 'Mall Tour!' })).toBeVisible()
  await expect.poll(() => page.locator('.hero-characters').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Abrir menú' }).click()
  await expect(page.getByRole('navigation', { name: 'Más secciones' }).getByRole('link', { name: 'Ranking' })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar menú' }).click()
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.getByRole('button', { name: 'Modo claro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('link', { name: 'Ver catálogo' }).click()
  await page.getByRole('button', { name: 'Lima Norte', exact: true }).click()
  await page.getByRole('searchbox').fill('Comas')
  await expect(page.getByRole('heading', { name: 'Mallplaza Comas' })).toBeVisible()
  await page.getByRole('searchbox').fill('sin coincidencias')
  await expect(page.getByText('No encontramos ese mall')).toBeVisible()
  await page.getByRole('button', { name: 'Limpiar filtros' }).click()
  await page.goto('/#/mapa')
  await expect(page.locator('.leaflet-marker-icon').first()).toBeVisible()
  await page.getByRole('combobox', { name: 'Zona', exact: true }).selectOption('Callao')
  await expect(page.getByRole('link', { name: /Cómo llegar a Mallplaza Bellavista/ })).toHaveAttribute('href', /google.com\/maps/)
  await page.goto('/#/pasaporte')
  await page.getByRole('button', { name: 'Girar la ruleta' }).click()
  await expect(page.getByText('Salió en la ruleta')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar destino' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('dos cuentas registran, revelan notas, comparten foto y descargan respaldo', async ({ browser }) => {
  test.setTimeout(55000)
  const primary = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const secondary = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const setup = fixture()
  await setup(primary)
  await setup(secondary)
  const guille = await primary.newPage()
  const lu = await secondary.newPage()
  await login(guille, 'guille')
  await login(lu, 'lu')
  await guille.goto('/#/malls/mallplaza-comas')
  await expect(guille.getByRole('heading', { name: 'Mallplaza Comas', level: 1, exact: true })).toBeVisible()
  await guille.locator('.detail-intro').getByRole('button', { name: 'Registrar visita', exact: true }).click()
  await expect(guille.getByRole('dialog').getByRole('combobox', { name: 'Mall', exact: true })).toHaveValue('mallplaza-comas')
  await guille.getByLabel('¿Qué comieron?').fill('Almuerzo de prueba')
  await guille.getByLabel('Transporte', { exact: true }).fill('4.50')
  await guille.getByLabel('Comida', { exact: true }).fill('14.00')
  await guille.getByLabel('Entretenimiento', { exact: true }).fill('0')
  await guille.getByRole('button', { name: 'Guardar visita' }).click()
  await expect(guille.getByText('Almuerzo de prueba')).toBeVisible()
  await guille.getByRole('button', { name: 'Editar salida' }).click()
  await guille.getByLabel('El mejor momento').fill('Recuerdo de prueba')
  await guille.getByRole('button', { name: 'Guardar visita' }).click()
  await expect(guille.getByText('Recuerdo de prueba')).toBeVisible()
  await guille.getByRole('button', { name: 'Agregar foto' }).click()
  await guille.getByLabel('Foto', { exact: true }).setInputFiles({ name: 'fixture.png', mimeType: 'image/png', buffer: transparentPng })
  await guille.getByLabel('Texto de la foto').fill('Foto aislada de prueba')
  await guille.getByRole('button', { name: 'Guardar foto' }).click()
  await expect(guille.getByText('Foto aislada de prueba')).toBeVisible()
  await guille.getByRole('link', { name: 'Ver ficha y reseñas' }).click()
  await guille.getByRole('button', { name: 'Calificar mall' }).click()
  for (const category of categories) await guille.getByLabel(category, { exact: true }).selectOption('9')
  await guille.getByLabel('Tu reseña').fill('Reseña privada de prueba')
  await guille.getByRole('button', { name: 'Guardar reseña' }).click()
  await expect(guille.getByText('Reseña privada de prueba')).toBeVisible()
  await lu.goto('/#/malls/mallplaza-comas')
  await lu.bringToFront()
  await expect(lu.getByRole('button', { name: 'Calificar mall' })).toBeVisible({ timeout: 16000 })
  await expect(lu.getByText('Reseña privada de prueba')).toHaveCount(0)
  await lu.getByRole('button', { name: 'Calificar mall' }).click()
  for (const category of categories) await lu.getByLabel(category, { exact: true }).selectOption('7')
  await lu.getByRole('button', { name: 'Guardar reseña' }).click()
  await expect(lu.getByText('80 / 100 juntos')).toBeVisible()
  await expect(lu.getByText('Reseña privada de prueba')).toBeVisible()
  const memory = lu.getByAltText('Foto aislada de prueba')
  await expect(memory).toBeVisible()
  await expect.poll(() => memory.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(12)
  await lu.goto('/#/ranking')
  await expect(lu.getByText('20 puntos de diferencia').first()).toBeVisible()
  await lu.goto('/#/ajustes')
  const download = lu.waitForEvent('download')
  await lu.getByRole('button', { name: 'Descargar respaldo JSON' }).click()
  expect((await download).suggestedFilename()).toMatch(/^mall-tour-.*\.json$/)
  await guille.goto('/#/album')
  await guille.getByRole('button', { name: 'Eliminar foto' }).click()
  await guille.getByRole('dialog').getByRole('button', { name: 'Eliminar', exact: true }).click()
  await expect(guille.getByText('Foto aislada de prueba')).toHaveCount(0)
  await guille.getByRole('button', { name: 'Eliminar salida' }).click()
  await guille.getByRole('dialog').getByRole('button', { name: 'Eliminar', exact: true }).click()
  await expect(guille.getByText('El álbum todavía está en blanco')).toBeVisible()
  await primary.close()
  await secondary.close()
})
