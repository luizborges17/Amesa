import React, { useEffect, useState } from 'react'
import { ArrowLeft, LogOut, Pencil, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { columns, price, supabase } from './data'
import { Brand, Modal, Photo } from './ui'

const blank = {
  name: '', description: '', category: '', price_cents: '', photo_url: '',
  sort_order: 0, published: false, featured: false, diameter_cm: '',
  glb_url: '', usdz_url: '', illustrative_model: true,
}

function Login() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: form.get('email').trim(),
        password: form.get('password'),
      })
      if (authError) setError(authError.code === 'invalid_credentials'
        ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar. Verifique sua conexão e tente novamente.')
    } finally { setBusy(false) }
  }
  return <form className="admin-card login" onSubmit={submit}>
    <h1>Acesso administrativo</h1>
    <label>E-mail<input name="email" type="email" autoComplete="username" required /></label>
    <label>Senha<input name="password" type="password" autoComplete="current-password" required /></label>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="button primary" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
  </form>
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
    if ((media[1] || media[2]) && !Number(fields.diameter_cm)) {
      setInvalid('Informe o diâmetro do prato para usar um modelo em realidade aumentada.')
      return
    }
    setInvalid('')
    save({
      name: fields.name.trim(), description: fields.description.trim(), category: fields.category.trim(),
      price_cents: Math.round(Number(amount.replace(',', '.')) * 100),
      photo_url: media[0], glb_url: media[1], usdz_url: media[2],
      diameter_cm: fields.diameter_cm ? Number(fields.diameter_cm) : null,
      sort_order: Number(fields.sort_order), published: fields.published,
      featured: fields.featured, illustrative_model: fields.illustrative_model,
    })
  }
  return <form className="dish-form" onSubmit={submit}>
    {field('name', 'Nome', { required: true, maxLength: 120 })}
    {field('category', 'Categoria', { required: true, maxLength: 60 })}
    <label className="full">Descrição<textarea required maxLength={600} rows={3} value={fields.description}
      onChange={event => update('description', event.target.value)} /></label>
    {field('price_cents', 'Preço em reais', { required: true, inputMode: 'decimal', placeholder: '62,00' })}
    {field('sort_order', 'Ordem de exibição', { type: 'number', min: 0, max: 2147483647, required: true })}
    <div className="full">{field('photo_url', 'Link da foto', { required: true })}</div>
    {checkbox('published', 'Publicado')}
    {checkbox('featured', 'Destaque da casa')}
    <fieldset className="full">
      <legend>Realidade aumentada</legend>
      {field('diameter_cm', 'Diâmetro em centímetros', { type: 'number', min: '0.01', max: '999.99', step: '0.01' })}
      {field('glb_url', 'Link GLB para Android')}
      {field('usdz_url', 'Link USDZ para iPhone')}
      {checkbox('illustrative_model', 'Modelo 3D ilustrativo')}
    </fieldset>
    {(invalid || error) && <p className="error full" role="alert">{invalid || error}</p>}
    <div className="form-actions full">
      <button type="button" className="button secondary" onClick={cancel} disabled={busy}>Cancelar</button>
      <button className="button primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar prato'}</button>
    </div>
  </form>
}

function DishManager() {
  const [rows, setRows] = useState(null)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    supabase.from('dishes').select(columns).order('sort_order').order('name').then(({ data, error: queryError }) => {
      if (!active) return
      if (queryError) {
        setRows([])
        setError('Não foi possível carregar os pratos.')
      } else setRows(data)
    })
    return () => { active = false }
  }, [version])

  async function mutate(query) {
    setError('')
    setBusy(true)
    try {
      const { error: mutationError } = await query.select('id').single()
      if (mutationError) {
        setError('Não foi possível concluir a alteração. Confira os dados e seu acesso.')
        return
      }
      setEditing(null)
      setDeleting(null)
      setVersion(previous => previous + 1)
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
            mutate(supabase.from('dishes').update({ published: !dish.published }).eq('id', dish.id))}>{dish.published ? 'Ocultar' : 'Publicar'}</button>
          <button type="button" className="icon-button" aria-label={`Editar ${dish.name}`} disabled={busy}
            onClick={() => { setError(''); setEditing(dish) }}><Pencil size={17} /></button>
          <button type="button" className="icon-button danger-text" aria-label={`Excluir ${dish.name}`} disabled={busy}
            onClick={() => { setError(''); setDeleting(dish) }}><Trash2 size={17} /></button>
        </div>
      </li>)}</ul>
    </>}
    {editing && <Modal title={editing.id ? 'Editar prato' : 'Cadastrar prato'} onClose={close}>
      <DishForm dish={editing} busy={busy} error={error} cancel={close} save={record => {
        const table = supabase.from('dishes')
        mutate(editing.id ? table.update(record).eq('id', editing.id) : table.insert(record))
      }} />
    </Modal>}
    {deleting && <Modal title="Excluir prato" onClose={close}>
      <p>Confirma a exclusão de <strong>{deleting.name}</strong>?</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="form-actions">
        <button type="button" className="button secondary" disabled={busy} onClick={close}>Cancelar</button>
        <button type="button" className="button primary" disabled={busy}
          onClick={() => mutate(supabase.from('dishes').delete().eq('id', deleting.id))}>{busy ? 'Excluindo…' : 'Excluir prato'}</button>
      </div>
    </Modal>}
  </>
}

export default function Admin() {
  const [session, setSession] = useState(undefined)
  const [access, setAccess] = useState(null)
  const [logoutError, setLogoutError] = useState(false)
  const userId = session?.user.id
  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, next) => {
      setSession(next)
    })
    return () => subscription.unsubscribe()
  }, [])
  useEffect(() => {
    setAccess(null)
    if (!userId) return
    let active = true
    supabase.from('menu_admins').select('user_id').eq('user_id', userId).maybeSingle()
      .then(({ data, error }) => { if (active) setAccess({ userId, allowed: Boolean(data), error }) })
    return () => { active = false }
  }, [userId])

  return <>
    <header className="site-header"><div className="wrap header-row">
      <Brand />
      <div className="header-actions">
        <Link className="button secondary" to="/"><ArrowLeft size={17} /> Cardápio</Link>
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
        access.allowed ? <DishManager key={userId} /> :
        <p className="admin-card" role="alert">Sua conta não tem autorização para administrar o cardápio.</p>}
    </main>
  </>
}
