import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { demo } from '../src/demo.js'

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`
}

export function validPassword(password, stored) {
  const [salt, hash] = stored.split(':')
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'))
}

const directory = resolve(process.env.AMESA_DATA_DIR || '.amesa')
mkdirSync(directory, { recursive: true })
export const db = new DatabaseSync(resolve(directory, 'amesa.sqlite'))
db.exec(`
  PRAGMA busy_timeout = 5000;
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS restaurants (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('active', 'inactive', 'suspended'))
  ) STRICT;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('master', 'owner')),
    restaurant_id TEXT UNIQUE REFERENCES restaurants(id) ON DELETE CASCADE,
    CHECK ((role = 'master' AND restaurant_id IS NULL) OR (role = 'owner' AND restaurant_id IS NOT NULL))
  ) STRICT;
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
  CREATE TABLE IF NOT EXISTS dishes (
    id TEXT PRIMARY KEY,
    restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    published INTEGER NOT NULL CHECK (published IN (0, 1)),
    details TEXT NOT NULL CHECK (json_valid(details))
  ) STRICT;
  CREATE INDEX IF NOT EXISTS dishes_restaurant ON dishes(restaurant_id, published);
  CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY,
    dish_id TEXT NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
    mime TEXT NOT NULL,
    bytes BLOB NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS media_dish ON media(dish_id);
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY) STRICT;
`)

export function transaction(work) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

transaction(() => {
  if (db.prepare("SELECT 1 FROM settings WHERE key = 'seed'").get()) return
  const restaurant = db.prepare("INSERT INTO restaurants VALUES (?, ?, ?, 'active')")
  const user = db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?)')
  const dish = db.prepare('INSERT INTO dishes VALUES (?, ?, ?, ?)')
  const olivaId = '20000000-0000-4000-8000-000000000001'
  const fornoId = '20000000-0000-4000-8000-000000000002'
  restaurant.run(olivaId, 'oliva', 'Trattoria Oliva')
  restaurant.run(fornoId, 'forno', 'Forno da Vila')
  user.run(randomUUID(), 'master@amesa.test', hashPassword('Master@Amesa26'), 'master', null)
  user.run(randomUUID(), 'oliva@amesa.test', hashPassword('Oliva@Amesa26'), 'owner', olivaId)
  user.run(randomUUID(), 'forno@amesa.test', hashPassword('Forno@Amesa26'), 'owner', fornoId)
  for (const { id, published, ...details } of demo) dish.run(id, olivaId, Number(published), JSON.stringify(details))
  for (const dishIndex of [1, 3, 4]) {
    const { id, published, ...details } = demo[dishIndex]
    dish.run(randomUUID(), fornoId, Number(published), JSON.stringify(details))
  }
  db.prepare("INSERT INTO settings VALUES ('seed')").run()
})
