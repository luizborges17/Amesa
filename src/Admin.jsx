import React, { useEffect, useState } from 'react'
import { ArrowLeft, LogOut, Pencil, Plus, Trash2 } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Login, useSession } from './Auth'
import { columns, price, restaurantColumns, supabase } from './data'
import { uploadDishMedia, validateMedia } from './media'
import { Brand, Modal, Photo } from './ui'

const blank = {
  name: '', description: '', category: '', price_cents: '', photo_url: '',
  photo_urls: [], sort_order: 0, published: false, featured: false, diameter_cm: '',
  glb_url: '', usdz_url: '', illustrative_model: true,
}

function DishForm({ dish, save, busy, error, cancel }) {
  const [fields, setFields] = useState(() => ({
    ...blank, ...dish,
    price_cents: dish.id ? (dish.price_cents / 100).toFixed(2).replace('.', ',') : '',
  }))
  const [invalid, setInvalid] = useState('')
  const update = (key, value) => setFields(previous => ({ ...previous, [key]: value }))
  const field = (key, label, props = {}) => <label>{label}
    <input {...props} value={fields[key] ?? ''} onChange={event => update(key, event.target.value)} />
  </label>
  const checkbox = (key, label) => <label className="check">
    <input type="checkbox" checked={fields[key]} onChange={event => update(key, event.target.checked)} />{label}
  </label>
  function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const file = name => form.get(name)?.size ? form.get(name) : null
    const files = {
      cover: file('cover'),
      gallery: form.getAll('gallery').filter(item => item.size),
      glb: file('glb'),
      usdz: file('usdz'),
    }
    const amount = fields.price_cents.trim()
    if (!/^\d{1,6}([,.]\d{1,2})?$/.test(amount)) {
      setInvalid('Informe o preço com até duas casas decimais, por exemplo 62,00.')
      return
    }
    const media = [fields.photo_url, fields.glb_url, fields.usdz_url].map(value => value?.trim() || null)
    if (media.some(value => value && !/^(https?:\/\/[^\s]+|\/[^/\s][^\s]*)$/.test(value))) {
      setInvalid('Informe links HTTP(S) ou caminhos locais iniciados por uma única barra.')
      return
    }
    if (!media[0] && !files.cover) {
      setInvalid('Envie uma foto de capa ou informe o link da foto.')
      return
    }
    if ((media[1] || media[2] || files.glb || files.usdz) && !Number(fields.diameter_cm)) {
      setInvalid('Informe o diâmetro do prato para usar um modelo em realidade aumentada.')
      return
    }
    if (fields.photo_urls.length + files.gallery.length > 16) {
      setInvalid('Adicione até 16 fotos de outros ângulos por prato.')
      return
    }
    try {
      for (const photo of [files.cover, ...files.gallery].filter(Boolean)) validateMedia(photo, 'photo')
      if (files.glb) validateMedia(files.glb, 'glb')
      if (files.usdz) validateMedia(files.usdz, 'usdz')
    } catch (validationError) {
      setInvalid(validationError.message)
      return
    }
    setInvalid('')
    save({
      name: fields.name.trim(), description: fields.description.trim(), category: fields.category.trim(),
      price_cents: Math.round(Number(amount.replace(',', '.')) * 100),
      photo_url: media[0], photo_urls: [...fields.photo_urls], glb_url: media[1], usdz_url: media[2],
      diameter_cm: fields.diameter_cm ? Number(fields.diameter_cm) : null,
      sort_order: Number(fields.sort_order), published: fields.published,
      featured: fields.featured, illustrative_model: fields.illustrative_model,
    }, files)
  }
  return <form className="dish-form" onSubmit={submit}>
    {field('name', 'Nome', { required: true, maxLength: 120 })}
    {field('category', 'Categoria', { required: true, maxLength: 60 })}
    <label className="full">Descrição<textarea required maxLength={600} rows={3} value={fields.description}
      onChange={event => update('description', event.target.value)} /></label>
    {field('price_cents', 'Preço em reais', { required: true, inputMode: 'decimal', placeholder: '62,00' })}
    {field('sort_order', 'Ordem de exibição', { type: 'number', min: 0, max: 2147483647, required: true })}
    <fieldset className="full">
      <legend>Fotos do prato</legend>
      <label>Enviar foto de capa<input type="file" name="cover" accept="image/jpeg,image/png,image/webp" /></label>
      {field('photo_url', 'Ou link da foto de capa')}
      <label>Enviar fotos de outros ângulos<input type="file" name="gallery" multiple accept="image/jpeg,image/png,image/webp" /></label>
      {fields.photo_urls.map((url, index) => <div className="media-row" key={url}>
        <img src={url} alt={`Ângulo ${index + 1}`} />
        <button className="button secondary" type="button" onClick={() => update('photo_urls', fields.photo_urls.filter(item => item !== url))}>Remover foto {index + 1}</button>
      </div>)}
    </fieldset>
    {checkbox('published', 'Publicado')}
    {checkbox('featured', 'Destaque da casa')}
    <fieldset className="full">
      <legend>Realidade aumentada</legend>
      <p>Use fotos de vários ângulos como referência para criar o modelo 3D em uma ferramenta de fotogrametria. Envie os arquivos gerados abaixo.</p>
      {field('diameter_cm', 'Diâmetro em centímetros', { type: 'number', min: '0.01', max: '999.99', step: '0.01' })}
      {field('glb_url', 'Link GLB para Android')}
      <label>Ou enviar GLB<input type="file" name="glb" accept=".glb" /></label>
      {field('usdz_url', 'Link USDZ para iPhone')}
      <label>Ou enviar USDZ<input type="file" name="usdz" accept=".usdz" /></label>
      {checkbox('illustrative_model', 'Modelo 3D ilustrativo')}
    </fieldset>
    {(invalid || error) && <p className="error full" role="alert">{invalid || error}</p>}
    <div className="form-actions full">
      <button type="button" className="button secondary" onClick={cancel} disabled={busy}>Cancelar</button>
      <button className="button primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar prato'}</button>
    </div>
  </form>
}

function DishManager({ restaurantId }) {
  const [rows, setRows] = useState(null)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    supabase.from('dishes').select(columns).eq('restaurant_id', restaurantId).order('sort_order').order('name').then(({ data, error: queryError }) => {
      if (!active) return
      if (queryError) {
        setRows([])
        setError('Não foi possível carregar os pratos.')
      } else setRows(data)
    })
    return () => { active = false }
  }, [version, restaurantId])

  async function mutate(makeQuery) {
    setError('')
    setBusy(true)
    try {
      const { error: mutationError } = await makeQuery()
      if (mutationError) {
        setError('Não foi possível concluir a alteração. Confira os dados e seu acesso.')
        return
      }
      setEditing(null)
      setDeleting(null)
      setVersion(previous => previous + 1)
    } catch (operationError) {
      setError(operationError.message || 'Não foi possível concluir a alteração.')
    } finally { setBusy(false) }
  }
  function close() {
    if (busy) return
    setEditing(null)
    setDeleting(null)
    setError('')
  }

  return <>
    <div className="admin-heading">
      <div><h1>Gerenciar cardápio</h1><p>Cadastre pratos e controle o que aparece no cardápio público.</p></div>
      <button type="button" className="button primary" onClick={() => { setError(''); setEditing({}) }}><Plus size={19} /> Cadastrar prato</button>
    </div>
    {!editing && !deleting && error && <p className="error" role="alert">{error}</p>}
    {rows === null ? <p role="status">Carregando pratos…</p> : <>
      {rows.length === 0 && <p className="page-state">Nenhum prato na lista.</p>}
      <ul className="admin-list">{rows.map(dish => <li key={dish.id}>
        <div className="admin-thumb"><Photo dish={dish} /></div>
        <div className="admin-item">
          <strong>{dish.name}</strong>
          <small>{dish.category} · {price(dish.price_cents)}</small>
        </div>
        <span className={dish.published ? 'status published' : 'status'}>{dish.published ? 'Publicado' : 'Oculto'}</span>
        <div className="admin-actions">
          <button type="button" className="button secondary" disabled={busy} onClick={() =>
            mutate(() => supabase.from('dishes').update({ published: !dish.published }).eq('restaurant_id', restaurantId).eq('id', dish.id).select('id').single())}>{dish.published ? 'Ocultar' : 'Publicar'}</button>
          <button type="button" className="icon-button" aria-label={`Editar ${dish.name}`} disabled={busy}
            onClick={() => { setError(''); setEditing(dish) }}><Pencil size={17} /></button>
          <button type="button" className="icon-button danger-text" aria-label={`Excluir ${dish.name}`} disabled={busy}
            onClick={() => { setError(''); setDeleting(dish) }}><Trash2 size={17} /></button>
        </div>
      </li>)}</ul>
    </>}
    {editing && <Modal title={editing.id ? 'Editar prato' : 'Cadastrar prato'} onClose={close}>
      <DishForm dish={editing} busy={busy} error={error} cancel={close} save={(record, files) => mutate(async () => {
        const uploaded = await uploadDishMedia(restaurantId, record, files)
        const table = supabase.from('dishes')
        const query = editing.id ? table.update(record).eq('restaurant_id', restaurantId).eq('id', editing.id)
          : table.insert({ ...record, restaurant_id: restaurantId })
        const result = await query.select('id').single()
        if (result.error && result.status >= 400 && result.status < 500 && uploaded.length) {
          await supabase.storage.from('menu-media').remove(uploaded)
        }
        return result
      })} />
    </Modal>}
    {deleting && <Modal title="Excluir prato" onClose={close}>
      <p>Confirma a exclusão de <strong>{deleting.name}</strong>?</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="form-actions">
        <button type="button" className="button secondary" disabled={busy} onClick={close}>Cancelar</button>
        <button type="button" className="button primary" disabled={busy}
          onClick={() => mutate(() => supabase.from('dishes').delete().eq('restaurant_id', restaurantId).eq('id', deleting.id).select('id').single())}>{busy ? 'Excluindo…' : 'Excluir prato'}</button>
      </div>
    </Modal>}
  </>
}

export default function Admin() {
  const { slug } = useParams()
  return <RestaurantAdmin key={slug.toLowerCase()} slug={slug.toLowerCase()} />
}

function RestaurantAdmin({ slug }) {
  const session = useSession()
  const [access, setAccess] = useState(null)
  const [logoutError, setLogoutError] = useState(false)
  const userId = session?.user.id
  useEffect(() => {
    setAccess(null)
    if (!userId) return
    let active = true
    async function verify() {
      const { data: restaurant, error } = await supabase.from('restaurants')
        .select(restaurantColumns).eq('slug', slug).maybeSingle()
      if (!active) return
      if (error || !restaurant || restaurant.status !== 'active') {
        setAccess({ userId, restaurant, error, allowed: false })
        return
      }
      const result = await supabase.rpc('my_restaurant_access', { target_id: restaurant.id })
      if (active) setAccess({ userId, restaurant, error: result.error, allowed: result.data === true })
    }
    verify()
    return () => { active = false }
  }, [userId, slug])
  const path = `/${slug}`

  return <>
    <header className="site-header"><div className="wrap header-row">
      <Brand name={access?.restaurant?.name ?? 'Amesa'} to={path} caption="PAINEL DO RESTAURANTE" />
      <div className="header-actions">
        <Link className="button secondary" to={path}><ArrowLeft size={17} /> Cardápio</Link>
        {userId && <button className="button secondary" type="button" onClick={async () => {
          setLogoutError(false)
          const { error } = await supabase.auth.signOut()
          if (error) setLogoutError(true)
        }}><LogOut size={17} /> Sair</button>}
      </div>
    </div></header>
    <main className="wrap admin">
      {logoutError && <p className="error" role="alert">Não foi possível sair da conta. Tente novamente.</p>}
      {!supabase ? <div className="admin-card"><h1>Painel administrativo</h1><p>Configure o Supabase conforme o README para acessar o painel.</p></div> :
        session === null ? <Login /> :
        !access || access.userId !== userId ? <p role="status">Verificando acesso…</p> :
        access.error ? <p role="alert" className="error">Não foi possível verificar a autorização. Recarregue a página para tentar novamente.</p> :
        access.allowed ? <DishManager key={`${userId}:${access.restaurant.id}`} restaurantId={access.restaurant.id} /> :
        <p className="admin-card" role="alert">O painel está indisponível para este restaurante ou esta conta.</p>}
    </main>
  </>
}
