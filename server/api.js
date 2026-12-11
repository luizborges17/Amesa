import express from 'express'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { db, hashPassword, transaction, validPassword } from './database.js'
import { InputError, listDishes, parseDish, saveDish } from './dishes.js'

const cookie = 'amesa_session'
const sessionAge = 8 * 60 * 60 * 1000
const cookieOptions = req => ({ httpOnly: true, sameSite: 'strict', secure: req.secure, path: '/' })
const digest = token => createHash('sha256').update(token).digest('hex')

function sessionToken(req) {
  const value = req.headers.cookie?.match(/(?:^|;\s*)amesa_session=([a-f0-9]{64})(?:;|$)/)?.[1]
  return value && digest(value)
}

function currentUser(req) {
  const token = sessionToken(req)
  return token ? db.prepare(`
    SELECT u.id, u.role, u.restaurant_id FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND s.expires > ?
  `).get(token, Date.now()) : undefined
}

function checkMaster(req, res, next) {
  if (req.user?.role !== 'master') return res.status(403).json({ error: 'Acesso exclusivo do administrador master.' })
  next()
}

function checkOwner(req, res, next) {
  if (req.user?.role !== 'owner' || req.user.restaurant_id !== req.params.restaurantId) {
    return res.status(403).json({ error: 'Sua conta não administra este restaurante.' })
  }
  const row = db.prepare('SELECT status FROM restaurants WHERE id = ?').get(req.params.restaurantId)
  if (row?.status !== 'active') return res.status(403).json({ error: 'O restaurante está indisponível para edição.' })
  next()
}

const masterRestaurants = `
  SELECT r.*, u.email AS owner_email FROM restaurants r LEFT JOIN users u ON u.restaurant_id = r.id
`

function updateRestaurant(id, body) {
  const { name, slug, status, email, password } = body ?? {}
  const address = typeof slug === 'string' && slug.trim().toLowerCase()
  const owner = typeof email === 'string' && email.trim().toLowerCase()
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 120 ||
      !/^[a-z0-9][a-z0-9-]{0,62}$/.test(address) || ['admin', 'api', 'assets', 'fotos', 'modelos'].includes(address) ||
      !['active', 'inactive', 'suspended'].includes(status) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(owner) || owner.length > 254 ||
      typeof password !== 'string' || (password && (password.length < 8 || password.length > 128)) || (!id && !password)) {
    throw new InputError('Confira o endereço, o e-mail e a senha do responsável.')
  }
  return transaction(() => {
    if (id) {
      const current = db.prepare(`${masterRestaurants} WHERE r.id = ?`).get(id)
      if (!current) return null
      if (owner !== current.owner_email && !password) throw new InputError('Defina uma senha ao trocar o e-mail.')
      db.prepare('UPDATE restaurants SET name = ?, slug = ?, status = ? WHERE id = ?').run(name.trim(), address, status, id)
      if (password) {
        db.prepare('UPDATE users SET email = ?, password = ? WHERE restaurant_id = ?').run(owner, hashPassword(password), id)
        db.prepare('DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE restaurant_id = ?)').run(id)
      }
    } else {
      id = randomUUID()
      db.prepare('INSERT INTO restaurants VALUES (?, ?, ?, ?)').run(id, address, name.trim(), status)
      db.prepare("INSERT INTO users VALUES (?, ?, ?, 'owner', ?)").run(randomUUID(), owner, hashPassword(password), id)
    }
    return { id }
  })
}

export const api = express.Router()
api.use((req, res, next) => {
  res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  const origin = req.get('origin')
  if (origin && !['GET', 'HEAD'].includes(req.method) && origin !== `${req.protocol}://${req.get('host')}`) {
    return res.status(403).json({ error: 'Origem inválida.' })
  }
  req.user = currentUser(req)
  next()
})
api.use(express.json({ limit: '32kb' }))

api.get('/session', (req, res) => res.json(req.user ?? null))
api.post('/login', (req, res) => {
  const { email, password, master } = req.body ?? {}
  const user = typeof email === 'string' && email.length <= 254
    ? db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase()) : null
  if (!user || typeof password !== 'string' || password.length > 128 ||
      user.role !== (master === true ? 'master' : 'owner') || !validPassword(password, user.password)) {
    return res.status(401).json({ error: 'E-mail ou senha incorretos para este painel.' })
  }
  const token = randomBytes(32).toString('hex')
  const previous = sessionToken(req)
  db.prepare('DELETE FROM sessions WHERE expires <= ? OR token = ?').run(Date.now(), previous ?? '')
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), user.id, Date.now() + sessionAge)
  res.cookie(cookie, token, { ...cookieOptions(req), maxAge: sessionAge }).json({ id: user.id, role: user.role, restaurant_id: user.restaurant_id })
})
api.post('/logout', (req, res) => {
  const token = sessionToken(req)
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
  res.clearCookie(cookie, cookieOptions(req)).json(null)
})

api.get('/menus/:slug', (req, res) => {
  const restaurant = db.prepare("SELECT * FROM restaurants WHERE slug = ? AND status = 'active'").get(req.params.slug)
  res.json(restaurant ? { restaurant, dishes: listDishes(restaurant.id, false) } : null)
})
api.get('/owner/:slug', (req, res) => {
  const restaurant = db.prepare('SELECT * FROM restaurants WHERE slug = ?').get(req.params.slug)
  if (!restaurant || req.user?.role !== 'owner' || req.user.restaurant_id !== restaurant.id || restaurant.status !== 'active') {
    return res.status(403).json({ error: 'O painel está indisponível para este restaurante ou esta conta.' })
  }
  res.json(restaurant)
})

api.get('/restaurants', checkMaster, (_req, res) => res.json(db.prepare(`${masterRestaurants} ORDER BY r.name`).all()))
api.post('/restaurants', checkMaster, (req, res) => res.status(201).json(updateRestaurant(null, req.body)))
api.put('/restaurants/:id', checkMaster, (req, res) => {
  const result = updateRestaurant(req.params.id, req.body)
  res.status(result ? 200 : 404).json(result ?? { error: 'Restaurante indisponível.' })
})
api.delete('/restaurants/:id', checkMaster, (req, res) => {
  const result = db.prepare('DELETE FROM restaurants WHERE id = ?').run(req.params.id)
  res.status(result.changes ? 200 : 404).json(result.changes ? null : { error: 'Restaurante indisponível.' })
})

const dishes = '/restaurants/:restaurantId/dishes'
const multipart = express.raw({ type: 'multipart/form-data', limit: '80mb' })
api.get(dishes, checkOwner, (req, res) => res.json(listDishes(req.params.restaurantId, true)))
api.post(dishes, checkOwner, multipart, async (req, res) => {
  const record = await parseDish(req)
  req.user = currentUser(req)
  checkOwner(req, res, () => res.status(201).json(saveDish(randomUUID(), req.params.restaurantId, record, false)))
})
api.put(`${dishes}/:id`, checkOwner, multipart, async (req, res) => {
  const record = await parseDish(req)
  req.user = currentUser(req)
  const { id, restaurantId } = req.params
  checkOwner(req, res, () => {
    if (!db.prepare('SELECT id FROM dishes WHERE restaurant_id = ? AND id = ?').get(restaurantId, id)) {
      return res.status(404).json({ error: 'Prato indisponível.' })
    }
    res.json(saveDish(id, restaurantId, record, true))
  })
})
api.patch(`${dishes}/:id`, checkOwner, (req, res) => {
  if (typeof req.body?.published !== 'boolean') throw new InputError('Informe o estado de publicação.')
  const result = db.prepare('UPDATE dishes SET published = ? WHERE restaurant_id = ? AND id = ?')
    .run(Number(req.body.published), req.params.restaurantId, req.params.id)
  res.status(result.changes ? 200 : 404).json(result.changes ? null : { error: 'Prato indisponível.' })
})
api.delete(`${dishes}/:id`, checkOwner, (req, res) => {
  const result = db.prepare('DELETE FROM dishes WHERE restaurant_id = ? AND id = ?').run(req.params.restaurantId, req.params.id)
  res.status(result.changes ? 200 : 404).json(result.changes ? null : { error: 'Prato indisponível.' })
})
api.get('/media/:id', (req, res) => {
  const media = db.prepare(`
    SELECT m.bytes, m.mime FROM media m JOIN dishes d ON m.dish_id = d.id
    JOIN restaurants r ON d.restaurant_id = r.id
    WHERE m.id = ? AND r.status = 'active' AND (d.published OR r.id = ?)
  `).get(req.params.id, req.user?.restaurant_id ?? '')
  if (!media) return res.sendStatus(404)
  res.type(media.mime).send(Buffer.from(media.bytes))
})

api.use((_req, res) => res.status(404).json({ error: 'Endereço indisponível.' }))
api.use((error, _req, res, _next) => {
  if (error instanceof InputError) return res.status(400).json({ error: error.message })
  if (error.status === 413) return res.status(413).json({ error: 'Os arquivos podem somar até 80 MB por envio.' })
  if (error.errcode === 2067) return res.status(409).json({ error: 'Esse endereço ou e-mail já está em uso.' })
  if (error.status === 400) return res.status(400).json({ error: 'Pedido inválido.' })
  console.error(error)
  res.status(500).json({ error: 'Não foi possível concluir a operação.' })
})
