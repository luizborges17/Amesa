import React, { Suspense, lazy, useEffect, useState } from 'react'
import { ArrowRight, Box, ChefHat, Coffee, CookingPot, IceCreamCone, Plus, QrCode, ShoppingBag, Utensils } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { categoryOrder, columns, demo, hasAR, price, restaurantColumns, supabase } from './data'
import { Brand, Modal, Photo, Quantity } from './ui'

const AR = lazy(() => import('./PlateAR'))
const storageKey = 'oliva.selection.v1'
const categoryIcons = { Entradas: ChefHat, Principais: CookingPot, Sobremesas: IceCreamCone, Bebidas: Coffee }

function readSelection(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key))
    return Object.fromEntries(Object.entries(value ?? {}).filter(([, amount]) =>
      Number.isInteger(amount) && amount > 0 && amount <= 99))
  } catch {
    return {}
  }
}

function ShareMenu({ path, name }) {
  const link = new URL(path, import.meta.env.VITE_MENU_PUBLIC_URL || window.location.origin).href
  const [code, setCode] = useState('')
  const [error, setError] = useState(false)
  useEffect(() => {
    let active = true
    import('qrcode').then(({ default: qr }) => qr.toDataURL(link, { width: 448, margin: 4 }))
      .then(image => { if (active) setCode(image) })
      .catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [link])
  return <div className="share-menu">
    <p>Aponte a câmera do celular para abrir o cardápio.</p>
    {code && <img src={code} alt={`QR code do cardápio de ${name}`} width="224" height="224" />}
    {error && <p role="alert">QR code indisponível.</p>}
    <a href={link}>{link}</a>
    {code && <a className="button secondary" href={code} download={`cardapio-${path.slice(1)}.png`}>Baixar QR code</a>}
  </div>
}

export default function Menu() {
  const { slug = 'oliva' } = useParams()
  return <RestaurantMenu key={slug.toLowerCase()} slug={slug.toLowerCase()} />
}

const demoRestaurant = { id: 'demo', slug: 'oliva', name: 'Trattoria Oliva' }

function RestaurantMenu({ slug }) {
  const [restaurant, setRestaurant] = useState(supabase ? null : slug === 'oliva' ? demoRestaurant : null)
  const [unavailable, setUnavailable] = useState(!supabase && slug !== 'oliva')
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase.from('restaurants').select(restaurantColumns).eq('slug', slug).eq('status', 'active').maybeSingle()
      .then(({ data, error: queryError }) => {
        if (!active) return
        if (queryError) setError(true)
        else if (!data) setUnavailable(true)
        else setRestaurant(data)
      })
    return () => { active = false }
  }, [slug, attempt])
  if (error) return <p className="page-state" role="alert">Não foi possível abrir o cardápio. <button className="button secondary" onClick={() => { setError(false); setAttempt(n => n + 1) }}>Tentar novamente</button></p>
  if (unavailable) return <p className="page-state" role="status">Cardápio indisponível.</p>
  if (!restaurant) return <p className="page-state" role="status">Carregando restaurante…</p>
  return <MenuContent key={restaurant.id} restaurant={restaurant} />
}

function MenuContent({ restaurant }) {
  const path = `/${restaurant.slug}`
  const legacy = restaurant.id === 'demo' || restaurant.id === '20000000-0000-4000-8000-000000000001'
  const key = legacy ? storageKey : `${storageKey}.${restaurant.id}`
  const brand = restaurant.slug === 'oliva' && restaurant.name === 'Trattoria Oliva'
    ? { to: path }
    : { to: path, name: restaurant.name, caption: 'CARDÁPIO' }
  const [dishes, setDishes] = useState(supabase ? null : demo)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [category, setCategory] = useState(null)
  const [selection, setSelection] = useState(() => readSelection(key))
  const [modal, setModal] = useState(null)

  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase.from('dishes').select(columns).eq('restaurant_id', restaurant.id).eq('published', true)
      .order('sort_order').order('name').then(({ data, error: queryError }) => {
        if (!active) return
        if (queryError) setError(true)
        else {
          setDishes(data)
          const available = new Set(data.map(dish => dish.id))
          setSelection(previous => Object.fromEntries(Object.entries(previous).filter(([id]) => available.has(id))))
        }
      })
    return () => { active = false }
  }, [attempt, restaurant.id])

  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(selection)) } catch { /* A seleção continua disponível na sessão. */ }
  }, [selection, key])

  function change(id, delta) {
    setSelection(previous => {
      const next = { ...previous }
      const amount = Math.min((Object.hasOwn(previous, id) ? previous[id] : 0) + delta, 99)
      if (amount > 0) next[id] = amount
      else delete next[id]
      return next
    })
  }

  const items = dishes ?? []
  const featured = items.find(dish => dish.featured)
  const categories = [...new Set(items.map(dish => dish.category))]
    .sort((a, b) => (categoryOrder.includes(a) ? categoryOrder.indexOf(a) : categoryOrder.length)
      - (categoryOrder.includes(b) ? categoryOrder.indexOf(b) : categoryOrder.length) || a.localeCompare(b, 'pt-BR'))
  const visible = items.filter(dish => category === null || dish.category === category)
  const selected = items.filter(dish => selection[dish.id] > 0)
  const count = selected.reduce((sum, dish) => sum + selection[dish.id], 0)
  const total = selected.reduce((sum, dish) => sum + dish.price_cents * selection[dish.id], 0)

  return <>
    <header className="site-header">
      <div className="wrap header-row">
        <Brand {...brand} />
        <div className="header-actions">
          <button className="icon-button" type="button" aria-label="QR code do cardápio" onClick={() => setModal('qr')}><QrCode size={20} /></button>
          <button className="button cart-button" type="button" onClick={() => setModal('selection')}>
            <ShoppingBag size={17} /><span>Minha seleção</span><b aria-label={`${count} itens`}>{count}</b>
          </button>
        </div>
      </div>
    </header>
    <main className="wrap menu">
      {featured && <section className="hero" aria-labelledby="feature-title">
        <div className="hero-photo"><Photo dish={featured} eager /></div>
        <div className="hero-info">
          <span className="eyebrow"><span /> DESTAQUE DA CASA</span>
          <h1 id="feature-title">{featured.name}</h1>
          <p>{featured.description}</p>
          {hasAR(featured) && <button className="button hero-button" type="button" onClick={() => setModal(featured)}>
            <Box size={18} /> Ver na minha mesa <ArrowRight size={17} />
          </button>}
        </div>
      </section>}
      <section aria-labelledby="menu-title">
        <div className="menu-heading">
          {featured ? <h2 id="menu-title">Nosso cardápio</h2> : <h1 id="menu-title">Nosso cardápio</h1>}
          <p>Escolha seus pratos e mostre a seleção ao garçom.</p>
        </div>
        <div className="categories" role="group" aria-label="Categorias">
          {[null, ...categories].map(name => {
            const Icon = Object.hasOwn(categoryIcons, name) ? categoryIcons[name] : Utensils
            return <button type="button" key={name === null ? 'all' : `category-${name}`} aria-pressed={name === category} onClick={() => setCategory(name)}>
              <Icon size={16} /> {name ?? 'Todos'}
            </button>
          })}
        </div>
        {!dishes && !error && <p className="page-state" role="status">Carregando cardápio…</p>}
        {error && <div className="page-state" role="alert">O cardápio está indisponível. <button className="button secondary" onClick={() => { setError(false); setAttempt(value => value + 1) }}>Tentar novamente</button></div>}
        {dishes && !visible.length && <p className="page-state">Nenhum prato disponível nesta categoria.</p>}
        <div className="dish-grid">
          {visible.map(dish => <article className="dish" key={dish.id}>
            <div className="dish-photo">
              <Photo dish={dish} />
              {hasAR(dish) && <button type="button" className="photo-action" onClick={() => setModal(dish)} aria-label={`Ver ${dish.name} na minha mesa`}><Box size={16} /> Ver em RA</button>}
            </div>
            <div className="dish-info">
              <span className="dish-category">{dish.category}</span>
              <h3>{dish.name}</h3>
              <p>{dish.description}</p>
              {!!dish.photo_urls?.length && <details className="dish-gallery">
                <summary>Mais fotos</summary>
                <div>{dish.photo_urls.map(url => <img key={url} src={url} alt={`Outro ângulo de ${dish.name}`} loading="lazy" />)}</div>
              </details>}
              <div className="dish-bottom">
                <strong>{price(dish.price_cents)}</strong>
                {selection[dish.id] ? <Quantity dish={dish} amount={selection[dish.id]} change={change} /> :
                  <button className="add-button" type="button" aria-label={`Adicionar ${dish.name}`} onClick={() => change(dish.id, 1)}><Plus size={21} /></button>}
              </div>
            </div>
          </article>)}
        </div>
      </section>
    </main>
    <footer className="wrap site-footer"><Brand {...brand} /></footer>
    {count > 0 && <div className="selection-bar">
      <button type="button" className="button primary" onClick={() => setModal('selection')}>
        <ShoppingBag size={18} /> Ver seleção <span>{count} {count === 1 ? 'item' : 'itens'}</span><strong>{price(total)}</strong>
      </button>
    </div>}
    {modal === 'qr' && <Modal title="QR code do cardápio" onClose={() => setModal(null)}><ShareMenu path={path} name={restaurant.name} /></Modal>}
    {modal === 'selection' && <Modal title="Minha seleção" onClose={() => setModal(null)}>
      {count ? <>
        <p>Mostre este resumo ao garçom para fazer o pedido.</p>
        <ul className="selection-list">{selected.map(dish => <li key={dish.id}>
          <div><strong>{dish.name}</strong><small>{price(dish.price_cents * selection[dish.id])}</small></div>
          <Quantity dish={dish} amount={selection[dish.id]} change={change} />
        </li>)}</ul>
        <div className="total"><span>Total</span><strong>{price(total)}</strong></div>
      </> : <p>Sua seleção está vazia. Adicione pratos pelo cardápio.</p>}
    </Modal>}
    {modal && typeof modal === 'object' && <Modal title="Ver na minha mesa" onClose={() => setModal(null)}>
      <Suspense fallback={<p role="status">Carregando visualização…</p>}><AR dish={modal} /></Suspense>
    </Modal>}
  </>
}
