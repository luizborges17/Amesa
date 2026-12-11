import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Login, useSession } from './Auth'
import { restaurantColumns, restaurantStatuses, supabase } from './data'
import { Brand, Modal } from './ui'

const empty = { name: '', slug: '', status: 'active', restaurant_owners: null }

function RestaurantManager() {
  const [restaurants, setRestaurants] = useState(null)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    supabase.from('restaurants').select(`${restaurantColumns},restaurant_owners(email)`).order('name')
      .then(({ data, error: queryError }) => {
        if (!active) return
        setRestaurants(data ?? [])
        if (queryError) setError('Não foi possível carregar os restaurantes.')
      })
    return () => { active = false }
  }, [version])

  function close() {
    if (busy) return
    setEditing(null)
    setDeleting(null)
    setError('')
  }

  async function mutate(query) {
    setError('')
    setBusy(true)
    try {
      const { error: updateError } = await query
      if (updateError) {
        setError(updateError.code === '23505' ? 'Esse endereço já está em uso.' : 'Não foi possível concluir. Confira os dados e seu acesso.')
        return
      }
      setEditing(null)
      setDeleting(null)
      setVersion(previous => previous + 1)
    } finally { setBusy(false) }
  }

  function save(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    mutate(supabase.rpc('save_restaurant', {
      target_id: editing.id ?? null,
      restaurant_name: form.get('name'),
      restaurant_slug: form.get('slug'),
      restaurant_status: form.get('status'),
      owner_email: form.get('email'),
    }))
  }

  return <>
    <div className="admin-heading">
      <div><h1>Restaurantes</h1><p>Gerencie os endereços, responsáveis e o acesso aos cardápios.</p></div>
      <button className="button primary" onClick={() => { setError(''); setEditing(empty) }}>Cadastrar restaurante</button>
    </div>
    {!editing && !deleting && error && <p className="error" role="alert">{error}</p>}
    {restaurants === null ? <p role="status">Carregando restaurantes…</p> :
      restaurants.length === 0 ? <p>Nenhum restaurante cadastrado.</p> :
        <ul className="admin-list restaurant-list">{restaurants.map(restaurant => <li key={restaurant.id}>
          <div className="admin-item">
            <strong>{restaurant.name}</strong>
            <small>{restaurant.restaurant_owners?.email ?? 'Responsável legado'}</small>
            <small className="restaurant-links"><Link to={`/${restaurant.slug}`}>/{restaurant.slug}</Link> <Link to={`/${restaurant.slug}/admin`}>Painel do restaurante</Link></small>
          </div>
          <span className={restaurant.status === 'active' ? 'status published' : 'status'}>{restaurantStatuses[restaurant.status]}</span>
          <div className="admin-actions">
            <button className="button secondary" disabled={busy} onClick={() => { setError(''); setEditing(restaurant) }}>Editar</button>
            <button className="button secondary danger-text" disabled={busy} onClick={() => { setError(''); setDeleting(restaurant) }}>Excluir</button>
          </div>
        </li>)}</ul>}
    {editing && <Modal title={editing.id ? 'Editar restaurante' : 'Cadastrar restaurante'} onClose={close}>
      <form className="login" onSubmit={save}>
        <label>Nome<input name="name" defaultValue={editing.name} required maxLength={120} /></label>
        <label>Endereço do cardápio<input name="slug" defaultValue={editing.slug} required maxLength={63}
          pattern="[A-Za-z0-9][A-Za-z0-9\-]{0,62}" placeholder="restaurante-a" /></label>
        <label>E-mail do responsável<input name="email" type="email" defaultValue={editing.restaurant_owners?.email ?? ''} required={!editing.id || !!editing.restaurant_owners} /></label>
        <label>Situação<select name="status" defaultValue={editing.status}>
          {Object.entries(restaurantStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <p>Restaurantes inativos ou suspensos ficam fora do ar e o responsável perde acesso à edição até a reativação.</p>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="form-actions">
          <button className="button secondary" type="button" onClick={close} disabled={busy}>Cancelar</button>
          <button className="button primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar restaurante'}</button>
        </div>
      </form>
    </Modal>}
    {deleting && <Modal title="Excluir restaurante" onClose={close}>
      <p>Excluir <strong>{deleting.name}</strong> também apaga seus pratos. Confirma a exclusão?</p>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="form-actions">
        <button className="button secondary" onClick={close} disabled={busy}>Cancelar</button>
        <button className="button primary" disabled={busy} onClick={() => mutate(supabase.from('restaurants').delete().eq('id', deleting.id).select('id').single())}>
          {busy ? 'Excluindo…' : 'Excluir restaurante'}
        </button>
      </div>
    </Modal>}
  </>
}

export default function Master() {
  const session = useSession()
  const userId = session?.user.id
  const [access, setAccess] = useState(null)
  const [logoutError, setLogoutError] = useState(false)
  useEffect(() => {
    setAccess(null)
    if (!userId) return
    let active = true
    supabase.from('master_admins').select('user_id').eq('user_id', userId).maybeSingle()
      .then(({ data, error }) => { if (active) setAccess({ userId, allowed: !!data, error }) })
    return () => { active = false }
  }, [userId])

  return <>
    <header className="site-header"><div className="wrap header-row">
      <Brand name="Amesa" to="/admin" caption="ADMINISTRAÇÃO" />
      {userId && <button className="button secondary" onClick={async () => {
        const { error } = await supabase.auth.signOut()
        setLogoutError(!!error)
      }}>Sair</button>}
    </div></header>
    <main className="wrap admin">
      {logoutError && <p className="error" role="alert">Não foi possível sair. Tente novamente.</p>}
      {!supabase ? <div className="admin-card"><h1>Administração master</h1><p>Configure o Supabase para entrar no painel.</p></div>
        : session === null ? <Login master />
          : access?.userId !== userId || !access ? <p role="status">Verificando acesso…</p>
            : access.error ? <p role="alert">Não foi possível verificar o acesso.</p>
              : access.allowed ? <RestaurantManager key={userId} />
                : <p className="admin-card" role="alert">Sua conta não tem acesso master.</p>}
    </main>
  </>
}
