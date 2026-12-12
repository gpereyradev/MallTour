import { neon } from '@neondatabase/serverless'
import { createHandler } from './handler.mjs'

const sql = neon(process.env.DATABASE_URL)
export default { fetch: createHandler((text, values) => sql.query(text, values), process.env.MALL_TOUR_ORIGIN ?? 'https://gpereyradev.github.io') }
