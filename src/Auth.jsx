import React, { useEffect, useState } from 'react'
import { request } from './api'

export function useSession() {
  const [session, setSession] = useState(undefined)
  useEffect(() => {
    let active = true
    const refresh = () => request('/session').then(({ data }) => { if (active) setSession(data) })
    refresh()
    window.addEventListener('amesa-session', refresh)
    return () => { active = false; window.removeEventListener('amesa-session', refresh) }
  }, [])
  return session
}

export function Login({ master = false }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = form.get('email').trim()
    setBusy(true)
    setError('')
    try {
      const { error: loginError } = await request('/login', { method: 'POST', body: { email, password: form.get('password'), master } })
      if (loginError) setError(loginError.message)
      else window.dispatchEvent(new Event('amesa-session'))
    } finally { setBusy(false) }
  }

  return <form className="admin-card login" onSubmit={submit}>
    <h1>{master ? 'Acesso master' : 'Acesso do restaurante'}</h1>
    <label>E-mail<input name="email" type="email" autoComplete="username" required /></label>
    <label>Senha<input name="password" type="password" autoComplete="current-password" required /></label>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="button primary" disabled={busy}>{busy ? 'Aguarde…' : 'Entrar'}</button>
  </form>
}
