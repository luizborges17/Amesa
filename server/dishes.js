import { randomUUID } from 'node:crypto'
import { db, transaction } from './database.js'

export class InputError extends Error {}

const photoTypes = ['image/jpeg', 'image/png', 'image/webp']
const modelTypes = { glb: 'model/gltf-binary', usdz: 'model/vnd.usdz+zip' }
export const mediaPrefix = '/api/media/'

export function dishRecord(row) {
  return { ...JSON.parse(row.details), id: row.id, published: !!row.published }
}

export function listDishes(restaurantId, includeHidden) {
  return db.prepare(`SELECT * FROM dishes WHERE restaurant_id = ? AND (published OR ?)
    ORDER BY json_extract(details, '$.sort_order'), json_extract(details, '$.name')`)
    .all(restaurantId, Number(includeHidden)).map(dishRecord)
}

function text(value, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new InputError('Confira os campos do prato.')
  return value.trim()
}

function url(value) {
  if (value == null || value === '') return null
  if (typeof value !== 'string' || !/^(https?:\/\/[^\s\\]+|\/[^/\s\\][^\s\\]*)$/.test(value)) {
    throw new InputError('Informe um link válido para a mídia.')
  }
  return value
}

async function file(entry, kind) {
  if (!(entry instanceof File) || !entry.size) return null
  if (entry.size > 20 * 1024 * 1024) throw new InputError('Cada arquivo pode ter até 20 MB.')
  if (kind === 'photo' ? !photoTypes.includes(entry.type) : !entry.name.toLowerCase().endsWith(`.${kind}`)) {
    throw new InputError('Formato de arquivo inválido.')
  }
  return { id: randomUUID(), bytes: Buffer.from(await entry.arrayBuffer()), mime: kind === 'photo' ? entry.type : modelTypes[kind] }
}

export async function parseDish(req) {
  let form, body
  try {
    form = await new Request('http://localhost', {
      method: 'POST', headers: { 'Content-Type': req.get('content-type') }, body: req.body,
    }).formData()
    body = JSON.parse(form.get('record'))
  } catch {
    throw new InputError('O formulário do prato está inválido.')
  }
  if (!body || !Number.isInteger(body.price_cents) || body.price_cents < 0 || body.price_cents > 99999999 ||
      !Number.isInteger(body.sort_order) || body.sort_order < 0 || body.sort_order > 2147483647 ||
      typeof body.published !== 'boolean' || !Array.isArray(body.photo_urls)) {
    throw new InputError('Confira o preço, a ordem e as fotos do prato.')
  }
  const gallery = form.getAll('gallery').filter(item => item instanceof File && item.size)
  if (body.photo_urls.length + gallery.length > 16) throw new InputError('Envie até 16 fotos adicionais por prato.')
  const details = {
    name: text(body.name, 120), category: text(body.category, 60), description: text(body.description, 600),
    price_cents: body.price_cents, sort_order: body.sort_order,
    featured: body.featured === true, illustrative_model: body.illustrative_model !== false,
    diameter_cm: body.diameter_cm ?? null,
    photo_url: url(body.photo_url), photo_urls: body.photo_urls.map(url).filter(Boolean),
    glb_url: url(body.glb_url), usdz_url: url(body.usdz_url),
  }
  if (details.diameter_cm !== null && (typeof details.diameter_cm !== 'number' || details.diameter_cm < 0.01 || details.diameter_cm > 999.99)) {
    throw new InputError('Informe um diâmetro entre 0,01 e 999,99 cm.')
  }
  const files = []
  async function attach(value, kind) {
    const entry = await file(value, kind)
    if (!entry) return null
    files.push(entry)
    return mediaPrefix + entry.id
  }
  details.photo_url = await attach(form.get('cover'), 'photo') || details.photo_url
  for (const entry of gallery) details.photo_urls.push(await attach(entry, 'photo'))
  details.glb_url = await attach(form.get('glb'), 'glb') || details.glb_url
  details.usdz_url = await attach(form.get('usdz'), 'usdz') || details.usdz_url
  if (!details.photo_url) throw new InputError('Informe uma foto de capa.')
  if ((details.glb_url || details.usdz_url) && !details.diameter_cm) throw new InputError('Informe o diâmetro do prato para RA.')
  return { details, files, published: Number(body.published) }
}

export function saveDish(id, restaurantId, { details, files, published }, existing) {
  return transaction(() => {
    const links = [details.photo_url, ...details.photo_urls, details.glb_url, details.usdz_url]
      .filter(link => link?.startsWith(mediaPrefix)).map(link => link.slice(mediaPrefix.length))
    const current = db.prepare('SELECT id FROM media WHERE dish_id = ?').all(id).map(row => row.id)
    const allowed = new Set([...current, ...files.map(entry => entry.id)])
    if (links.some(link => !allowed.has(link))) throw new InputError('O arquivo local não pertence a este prato.')
    if (existing) db.prepare('UPDATE dishes SET details = ?, published = ? WHERE id = ? AND restaurant_id = ?')
      .run(JSON.stringify(details), published, id, restaurantId)
    else db.prepare('INSERT INTO dishes VALUES (?, ?, ?, ?)').run(id, restaurantId, published, JSON.stringify(details))
    const insert = db.prepare('INSERT INTO media VALUES (?, ?, ?, ?)')
    for (const entry of files) insert.run(entry.id, id, entry.mime, entry.bytes)
    const remove = db.prepare('DELETE FROM media WHERE id = ?')
    for (const previous of current) if (!links.includes(previous)) remove.run(previous)
    return { id }
  })
}
