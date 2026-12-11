import { createClient } from '@supabase/supabase-js'

const { VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY } = import.meta.env
export const supabase = VITE_SUPABASE_URL && VITE_SUPABASE_PUBLISHABLE_KEY
  ? createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY)
  : null

export const columns = 'id,name,description,category,price_cents,photo_url,photo_urls,published,featured,diameter_cm,glb_url,usdz_url,illustrative_model,sort_order'
export const restaurantColumns = 'id,name,slug,status'
export const restaurantStatuses = { active: 'Ativo', inactive: 'Inativo', suspended: 'Suspenso' }
export const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const price = cents => money.format(cents / 100)
export const categoryOrder = ['Entradas', 'Principais', 'Sobremesas', 'Bebidas']
export const hasAR = dish => Boolean(dish.diameter_cm && (dish.glb_url || dish.usdz_url))

export const demo = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    name: 'Spaghetti alla Carbonara',
    description: 'Spaghetti com guanciale dourado, pecorino romano, gema e pimenta-do-reino.',
    category: 'Principais',
    price_cents: 6200,
    photo_url: '/fotos/carbonara.webp',
    published: true,
    featured: true,
    diameter_cm: 26,
    glb_url: '/modelos/carbonara.glb',
    usdz_url: '/modelos/carbonara.usdz',
    illustrative_model: true,
    sort_order: 10,
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    name: 'Bruschetta al Pomodoro',
    description: 'Pão rústico tostado, tomates frescos, manjericão e azeite extravirgem.',
    category: 'Entradas', price_cents: 3200, photo_url: '/fotos/bruschetta.webp',
    published: true, sort_order: 20,
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    name: 'Risotto ai Funghi',
    description: 'Arroz arbóreo cremoso com cogumelos salteados e lascas de parmesão.',
    category: 'Principais', price_cents: 6800, photo_url: '/fotos/risoto.webp',
    published: true, sort_order: 30,
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    name: 'Tiramisù da Casa',
    description: 'Mascarpone, café espresso e biscoitos italianos com cacau.',
    category: 'Sobremesas', price_cents: 2800, photo_url: '/fotos/tiramisu.webp',
    published: true, sort_order: 40,
  },
  {
    id: '10000000-0000-4000-8000-000000000005',
    name: 'Soda de Limão Siciliano',
    description: 'Limão siciliano, água com gás e gelo.',
    category: 'Bebidas', price_cents: 1800, photo_url: '/fotos/soda.webp',
    published: true, sort_order: 50,
  },
]
